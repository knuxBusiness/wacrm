"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { MessageTemplate } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  ChevronRight,
  LayoutTemplate,
  Loader2,
  RotateCcw,
  Upload,
} from "lucide-react";
import {
  extractTemplateVariables,
  extractVariableIndices,
} from "@/lib/whatsapp/template-validators";
import {
  MEDIA_HEADER_SPECS,
  isMediaHeaderKind,
  type MediaHeaderKind,
} from "@/lib/whatsapp/media-header-types";
import {
  MEDIA_MAX_BYTES_BY_KIND,
  uploadAccountMedia,
} from "@/lib/storage/upload-media";
import { WhatsAppTemplateLivePreview } from "@/components/whatsapp/template-live-preview";
import { useTranslations } from "next-intl";

export interface TemplateSendValues {
  body: string[];
  headerText?: string;
  headerMediaUrl?: string;
  buttonParams?: Record<number, string>;
}

interface TemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (template: MessageTemplate, values: TemplateSendValues) => void;
}

interface UrlButtonSlot {
  index: number;
  text: string;
  url: string;
}

/**
 * Templates may need values for: body variables, a text-header
 * variable, and per-URL-button suffixes. Collect them all so the
 * send-message path doesn't 400 on missing parameters.
 */
function collectVariableSlots(template: MessageTemplate): {
  bodyVars: string[];
  headerVar: string | null;
  urlButtonSlots: UrlButtonSlot[];
} {
  // Positional ({{1}}) or named ({{customer_name}}) — see
  // extractTemplateVariables. Missing a named variable here means the
  // send goes out with no parameters and Meta rejects it (#132000).
  const bodyVars = extractTemplateVariables(template.body_text);
  const headerVar =
    template.header_type === "text" && template.header_content
      ? (extractTemplateVariables(template.header_content)[0] ?? null)
      : null;
  const urlButtonSlots: UrlButtonSlot[] = [];
  (template.buttons ?? []).forEach((b, i) => {
    if (b.type === "URL" && extractVariableIndices(b.url).length > 0) {
      urlButtonSlots.push({ index: i, text: b.text, url: b.url });
    }
  });
  return { bodyVars, headerVar, urlButtonSlots };
}

export function TemplatePicker({
  open,
  onOpenChange,
  onSelect,
}: TemplatePickerProps) {
  const t = useTranslations("Inbox.templatePicker");
  const tTpl = useTranslations("Settings.templates");

  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MessageTemplate | null>(null);
  const [params, setParams] = useState<string[]>([]);
  const [headerText, setHeaderText] = useState<string>("");
  const [headerMediaUrl, setHeaderMediaUrl] = useState<string>("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const mediaFileRef = useRef<HTMLInputElement>(null);
  const [buttonParams, setButtonParams] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (!cancelled) {
          setTemplates([]);
          setLoading(false);
        }
        return;
      }

      // Scope by RLS (message_templates_select → is_account_member), NOT by
      // user_id. Templates are account-owned, so filtering on the caller's
      // user_id hid templates that a teammate created — leaving them unable
      // to send approved templates in a shared account.
      const { data, error } = await supabase
        .from("message_templates")
        .select("*")
        .eq("status", "APPROVED")
        .order("created_at", { ascending: false });

      if (cancelled) return;
      if (error) {
        console.error("Failed to fetch templates:", error);
        setTemplates([]);
      } else {
        setTemplates((data as MessageTemplate[]) ?? []);
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  function resetSelection() {
    setSelected(null);
    setParams([]);
    setHeaderText("");
    setHeaderMediaUrl("");
    setUploadingMedia(false);
    setButtonParams({});
  }

  function handleOpenChange(next: boolean) {
    if (!next) resetSelection();
    onOpenChange(next);
  }

  function pickTemplate(template: MessageTemplate) {
    const slots = collectVariableSlots(template);
    const hasMediaHeader = isMediaHeaderKind(template.header_type);
    const noInputsNeeded =
      !hasMediaHeader &&
      slots.bodyVars.length === 0 &&
      slots.headerVar === null &&
      slots.urlButtonSlots.length === 0;
    if (noInputsNeeded) {
      onSelect(template, { body: [] });
      handleOpenChange(false);
      return;
    }
    setSelected(template);
    setParams(new Array(slots.bodyVars.length).fill(""));
    setHeaderText("");
    setHeaderMediaUrl(template.header_media_url ?? "");
    setButtonParams({});
  }

  const mediaHeaderKind: MediaHeaderKind | null =
    selected && isMediaHeaderKind(selected.header_type)
      ? selected.header_type
      : null;

  const uploadLabelKey = {
    image: "uploadImage",
    video: "uploadVideo",
    document: "uploadDocument",
  } as const;
  const invalidTypeKey = {
    image: "toastInvalidImage",
    video: "toastInvalidVideo",
    document: "toastInvalidDocument",
  } as const;

  async function handleMediaUpload(file: File, kind: MediaHeaderKind) {
    if (!MEDIA_HEADER_SPECS[kind].mimeTypes.includes(file.type)) {
      toast.error(tTpl(invalidTypeKey[kind]));
      return;
    }
    const maxBytes = MEDIA_MAX_BYTES_BY_KIND[kind];
    if (file.size > maxBytes) {
      toast.error(
        tTpl("toastMediaTooLarge", {
          size: (file.size / 1024 / 1024).toFixed(1),
          max: Math.round(maxBytes / 1024 / 1024),
        }),
      );
      return;
    }
    setUploadingMedia(true);
    try {
      const { mediaUrl } = await uploadAccountMedia("chat-media", file);
      setHeaderMediaUrl(mediaUrl);
      toast.success(tTpl("toastUploadSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tTpl("toastUploadFailed"));
    } finally {
      setUploadingMedia(false);
    }
  }

  function confirm() {
    if (!selected) return;
    const values: TemplateSendValues = { body: params };
    if (headerText.trim()) values.headerText = headerText.trim();
    const trimmedMedia = headerMediaUrl.trim();
    if (mediaHeaderKind && trimmedMedia && trimmedMedia !== (selected.header_media_url ?? "")) {
      values.headerMediaUrl = trimmedMedia;
    }
    if (Object.keys(buttonParams).length > 0) {
      values.buttonParams = Object.fromEntries(
        Object.entries(buttonParams).map(([k, v]) => [Number(k), v.trim()]),
      );
    }
    onSelect(selected, values);
    handleOpenChange(false);
  }

  const slots = useMemo(
    () => (selected ? collectVariableSlots(selected) : null),
    [selected],
  );
  const canConfirm =
    !!selected &&
    !!slots &&
    !uploadingMedia &&
    (mediaHeaderKind === null ||
      headerMediaUrl.trim().length > 0 ||
      Boolean(selected.header_media_url)) &&
    slots.bodyVars.every((_, i) => (params[i] ?? "").trim().length > 0) &&
    (slots.headerVar === null || headerText.trim().length > 0) &&
    slots.urlButtonSlots.every(
      (s) => (buttonParams[s.index] ?? "").trim().length > 0,
    );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={
          selected
            ? "border-border bg-popover sm:max-w-3xl max-h-[90vh] overflow-y-auto"
            : "border-border bg-popover sm:max-w-lg"
        }
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-popover-foreground">
            <LayoutTemplate className="h-4 w-4 text-primary" />
            {selected ? selected.name : t("sendTemplate")}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {selected
              ? t("fillPlaceholders")
              : t("pickTemplate")}
          </DialogDescription>
        </DialogHeader>

        {!selected ? (
          <div className="max-h-[60vh] space-y-2 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : templates.length === 0 ? (
              <div className="rounded-md border border-border bg-background/50 p-6 text-center">
                <p className="text-sm text-popover-foreground">{t("noApprovedTemplates")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("noApprovedTemplatesHint")}
                </p>
              </div>
            ) : (
              templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => pickTemplate(t)}
                  className="w-full rounded-md border border-border bg-background/50 p-3 text-left transition-colors hover:border-primary/40 hover:bg-popover"
                >
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-popover-foreground">
                          {t.name}
                        </p>
                        <Badge className="border border-primary/30 bg-primary/20 text-[10px] text-primary">
                          {t.category}
                        </Badge>
                        {t.language && (
                          <span className="text-[10px] uppercase text-muted-foreground">
                            {t.language}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {t.body_text}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                  </div>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_310px] md:items-start">
            <div className="space-y-3 min-w-0">
              {mediaHeaderKind && (
                <div className="space-y-2 rounded-xl border border-border/80 bg-muted/35 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-popover-foreground">
                      {tTpl("header")} ({mediaHeaderKind})
                    </Label>
                    {selected?.header_media_url &&
                      headerMediaUrl.trim() !== selected.header_media_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setHeaderMediaUrl(selected.header_media_url ?? "")
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                        >
                          <RotateCcw className="size-3" />
                          {t("back")}
                        </button>
                      )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={mediaFileRef}
                      type="file"
                      accept={MEDIA_HEADER_SPECS[mediaHeaderKind].mimeTypes.join(",")}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleMediaUpload(f, mediaHeaderKind);
                        e.target.value = "";
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingMedia}
                      onClick={() => mediaFileRef.current?.click()}
                    >
                      {uploadingMedia ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Upload className="size-3.5" />
                      )}
                      {tTpl(uploadLabelKey[mediaHeaderKind])}
                    </Button>
                  </div>
                  <Input
                    value={headerMediaUrl}
                    onChange={(e) => setHeaderMediaUrl(e.target.value)}
                    placeholder={tTpl("mediaUrlPlaceholder", {
                      format: mediaHeaderKind,
                    })}
                  />
                </div>
              )}
              {slots?.headerVar && (
                <div className="space-y-1">
                  <Label className="text-xs text-popover-foreground">
                    {t("headerVarLabel", { var: `{{${slots.headerVar}}}` })}
                  </Label>
                  <Input
                    value={headerText}
                    onChange={(e) => setHeaderText(e.target.value)}
                    placeholder={t("headerValuePlaceholder")}
                  />
                </div>
              )}
              {slots?.bodyVars.map((v, i) => (
                <div key={v} className="space-y-1">
                  <Label className="text-xs text-popover-foreground">{t("bodyVarLabel", { var: `{{${v}}}` })}</Label>
                  <Input
                    value={params[i] ?? ""}
                    onChange={(e) => {
                      const next = [...params];
                      next[i] = e.target.value;
                      setParams(next);
                    }}
                    placeholder={t("bodyValuePlaceholder", { val: `{{${v}}}` })}
                  />
                </div>
              ))}
              {slots?.urlButtonSlots.map((slot) => (
                <div key={slot.index} className="space-y-1">
                  <Label className="text-xs text-popover-foreground">
                    {t("urlButtonVarLabel", { text: slot.text, var: "{{1}}" })}
                  </Label>
                  <Input
                    value={buttonParams[slot.index] ?? ""}
                    onChange={(e) =>
                      setButtonParams((prev) => ({
                        ...prev,
                        [slot.index]: e.target.value,
                      }))
                    }
                    placeholder={t("urlSuffixValuePlaceholder")}
                  />
                  <p className="text-[10px] text-muted-foreground break-all">
                    {t("finalUrl", { url: slot.url.replace(/\{\{1\}\}/g, buttonParams[slot.index] || "{{1}}") })}
                  </p>
                </div>
              ))}
            </div>

            <WhatsAppTemplateLivePreview
              name={selected.name}
              category={selected.category}
              language={selected.language}
              headerType={selected.header_type ?? "none"}
              headerText={selected.header_content}
              headerMediaUrl={
                headerMediaUrl.trim() || selected.header_media_url
              }
              headerSamples={headerText.trim() ? [headerText.trim()] : []}
              bodyText={selected.body_text}
              bodySamples={params}
              footerText={selected.footer_text}
              buttons={selected.buttons ?? []}
            />
          </div>
        )}

        <DialogFooter className="gap-2">
          {selected ? (
            <>
              <Button
                variant="outline"
                onClick={resetSelection}
                className="border-border text-popover-foreground hover:bg-muted"
              >
                <ArrowLeft className="h-4 w-4" />
                {t("back")}
              </Button>
              <Button
                disabled={!canConfirm}
                onClick={confirm}
                className="bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {t("send")}
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => handleOpenChange(false)}
              className="border-border text-popover-foreground hover:bg-muted"
            >
              {t("cancel")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
