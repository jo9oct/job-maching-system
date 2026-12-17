import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Cloud, KeyRound, Check } from "lucide-react";
import { useIntegrations, setIntegrations, hasOpenAi, hasCloudinary } from "@/lib/integrations";
import { toast } from "sonner";
import { useT } from "@/lib/language";

export const IntegrationsDialog = ({ trigger }: { trigger: React.ReactNode }) => {
  const t = useT();
  const cfg = useIntegrations();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(cfg);

  const save = () => {
    setIntegrations(form);
    toast.success(t("Integrations saved"), { description: t("Keys are stored only in this browser.") });
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setForm(cfg); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />{t("Integrations")}</DialogTitle>
          <DialogDescription>
            {t("Connect your own OpenAI and Cloudinary accounts. Credentials are saved only in this browser (localStorage) and never leave your device except to call those services directly.")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />OpenAI</p>
              {hasOpenAi() ? <Badge className="bg-emerald-500/15 text-emerald-500"><Check className="mr-1 h-3 w-3" />{t("Connected")}</Badge> : <Badge variant="secondary">{t("Not set")}</Badge>}
            </div>
            <div>
              <Label className="text-xs">{t("API key")}</Label>
              <Input type="password" className="mt-1" placeholder="sk-..." value={form.openaiKey} onChange={(e) => setForm({ ...form, openaiKey: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">{t("Model")}</Label>
              <Input className="mt-1" placeholder="gpt-4o-mini" value={form.openaiModel} onChange={(e) => setForm({ ...form, openaiModel: e.target.value })} />
            </div>
            <p className="text-[11px] text-muted-foreground">{t("Get a key at platform.openai.com → API keys.")}</p>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold"><Cloud className="h-4 w-4 text-primary" />Cloudinary</p>
              {hasCloudinary() ? <Badge className="bg-emerald-500/15 text-emerald-500"><Check className="mr-1 h-3 w-3" />{t("Connected")}</Badge> : <Badge variant="secondary">{t("Not set")}</Badge>}
            </div>
            <div>
              <Label className="text-xs">{t("Cloud name")}</Label>
              <Input className="mt-1" placeholder="your-cloud-name" value={form.cloudName} onChange={(e) => setForm({ ...form, cloudName: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">{t("Unsigned upload preset")}</Label>
              <Input className="mt-1" placeholder="ml_default" value={form.uploadPreset} onChange={(e) => setForm({ ...form, uploadPreset: e.target.value })} />
            </div>
            <p className="text-[11px] text-muted-foreground">{t("In Cloudinary → Settings → Upload, create an unsigned upload preset. Only the cloud name + preset are needed in the browser (no secret).")}</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={save}>{t("Save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
