import { useState, ReactNode } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import { useT } from "@/lib/language";

export const AddExperienceDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { addExperience } = useApp();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ role: "", company: "", years: "", desc: "" });
  const submit = () => {
    if (!f.role.trim() || !f.company.trim()) { toast.error(t("Role and company are required")); return; }
    addExperience({ role: f.role.trim(), company: f.company.trim(), years: f.years.trim() || "Present", desc: f.desc.trim() });
    toast.success(t("Experience added"));
    setF({ role: "", company: "", years: "", desc: "" });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Add experience")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("Role")} *</Label><Input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder={t("Frontend Engineer")} className="mt-1" /></div>
          <div><Label>{t("Company")} *</Label><Input value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} placeholder={t("Acme Studios")} className="mt-1" /></div>
          <div><Label>{t("Years")}</Label><Input value={f.years} onChange={(e) => setF({ ...f, years: e.target.value })} placeholder={t("2024 – Present")} className="mt-1" /></div>
          <div><Label>{t("Description")}</Label><Textarea value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} rows={3} className="mt-1" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddEducationDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { addEducation } = useApp();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ school: "", degree: "", years: "", gpa: "" });
  const submit = () => {
    if (!f.school.trim() || !f.degree.trim()) { toast.error(t("School and degree are required")); return; }
    addEducation({ school: f.school.trim(), degree: f.degree.trim(), years: f.years.trim() || "—", gpa: f.gpa.trim() });
    toast.success(t("Education added"));
    setF({ school: "", degree: "", years: "", gpa: "" });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Add education")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("School")} *</Label><Input value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} placeholder={t("UC Berkeley")} className="mt-1" /></div>
          <div><Label>{t("Degree")} *</Label><Input value={f.degree} onChange={(e) => setF({ ...f, degree: e.target.value })} placeholder={t("B.S. Computer Science")} className="mt-1" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("Years")}</Label><Input value={f.years} onChange={(e) => setF({ ...f, years: e.target.value })} placeholder={t("2022 – 2026")} className="mt-1" /></div>
            <div><Label>{t("GPA")}</Label><Input value={f.gpa} onChange={(e) => setF({ ...f, gpa: e.target.value })} placeholder={t("3.8 GPA")} className="mt-1" /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddCertificationDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { addCertification } = useApp();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const submit = () => {
    if (!v.trim()) { toast.error(t("Enter a certification")); return; }
    addCertification(v);
    toast.success(t("Certification added"));
    setV("");
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Add certification")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Label>{t("Certification name")}</Label>
          <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={t("AWS Cloud Practitioner")} autoFocus onKeyDown={(e) => e.key === "Enter" && submit()} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddSkillDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { addSkill } = useApp();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const submit = () => {
    if (!v.trim()) { toast.error(t("Enter a skill")); return; }
    addSkill(v);
    toast.success(`${t("Added skill:")} ${v.trim()}`);
    setV("");
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Add skill")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Label>{t("Skill name")}</Label>
          <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={t("GraphQL")} autoFocus onKeyDown={(e) => e.key === "Enter" && submit()} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const SimpleAddDialog = ({ trigger, title, label, placeholder, onAdd }: { trigger: ReactNode; title: string; label: string; placeholder: string; onAdd: (v: string) => void }) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const submit = () => {
    if (!v.trim()) { toast.error(t("Enter a value")); return; }
    onAdd(v);
    toast.success(`${t("Added:")} ${v.trim()}`);
    setV("");
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t(title)}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Label>{t(label)}</Label>
          <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={t(placeholder)} autoFocus onKeyDown={(e) => e.key === "Enter" && submit()} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddInterestDialog = ({ trigger }: { trigger: ReactNode }) => {
  const { addInterest } = useApp();
  return <SimpleAddDialog trigger={trigger} title="Add interest" label="Interest" placeholder="Open source" onAdd={addInterest} />;
};

export const AddLanguageDialog = ({ trigger }: { trigger: ReactNode }) => {
  const { addLanguage } = useApp();
  return <SimpleAddDialog trigger={trigger} title="Add language" label="Language" placeholder="French (Fluent)" onAdd={addLanguage} />;
};

/* ---------------- Rich employee-profile dialogs ---------------- */

export const AddProjectDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { addProject } = useApp();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", desc: "", tech: "", url: "", repo: "" });
  const submit = () => {
    if (!f.name.trim()) { toast.error(t("Project name is required")); return; }
    addProject({ name: f.name.trim(), desc: f.desc.trim(), tech: f.tech.trim(), url: f.url.trim(), repo: f.repo.trim() });
    toast.success(t("Project added"));
    setF({ name: "", desc: "", tech: "", url: "", repo: "" });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Add project")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("Project name")} *</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t("SkillExchange Dashboard")} className="mt-1" /></div>
          <div><Label>{t("Description")}</Label><Textarea value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} rows={3} className="mt-1" /></div>
          <div><Label>{t("Technologies used")}</Label><Input value={f.tech} onChange={(e) => setF({ ...f, tech: e.target.value })} placeholder={t("React, TypeScript, Tailwind")} className="mt-1" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("Project URL")}</Label><Input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder={t("https://demo.app")} className="mt-1" /></div>
            <div><Label>{t("GitHub / demo")}</Label><Input value={f.repo} onChange={(e) => setF({ ...f, repo: e.target.value })} placeholder={t("https://github.com/...")} className="mt-1" /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddAchievementDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { addAchievement } = useApp();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", kind: "Award", year: "", detail: "" });
  const submit = () => {
    if (!f.title.trim()) { toast.error(t("Title is required")); return; }
    addAchievement({ title: f.title.trim(), kind: f.kind, year: f.year.trim() || "—", detail: f.detail.trim() });
    toast.success(t("Achievement added"));
    setF({ title: "", kind: "Award", year: "", detail: "" });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Add achievement")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("Title")} *</Label><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={t("1st place — National Hackathon")} className="mt-1" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t("Type")}</Label>
              <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                {["Award", "Competition", "Publication", "Accomplishment"].map((k) => <option key={k}>{k}</option>)}
              </select>
            </div>
            <div><Label>{t("Year")}</Label><Input value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} placeholder={t("2026")} className="mt-1" /></div>
          </div>
          <div><Label>{t("Details")}</Label><Textarea value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} rows={3} className="mt-1" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddDocumentDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { addDocument } = useApp();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", kind: "CV/Resume", url: "" });
  const submit = async () => {
    if (!f.name.trim()) { toast.error(t("Document name is required")); return; }
    try {
      await addDocument({
        name: f.name.trim(),
        kind: f.kind as "CV/Resume" | "Certificate" | "Portfolio",
        url: f.url.trim(),
        added: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      });
      toast.success(t("Document added"));
      setF({ name: "", kind: "CV/Resume", url: "" });
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not save document to your profile."));
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("Add document")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("Document name")} *</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t("Alex_Morgan_CV.pdf")} className="mt-1" /></div>
          <div>
            <Label>{t("Type")}</Label>
            <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {["CV/Resume", "Certificate", "Portfolio"].map((k) => <option key={k}>{k}</option>)}
            </select>
          </div>
          <div><Label>{t("Link")}</Label><Input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder={t("https://...")} className="mt-1" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const EditProfessionalDialog = ({ trigger }: { trigger: ReactNode }) => {
  const t = useT();
  const { professional, updateProfessional } = useApp();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(professional);
  const submit = () => {
    updateProfessional(f);
    toast.success(t("Professional information updated"));
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setF(professional); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("Professional information")}</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label>{t("Department")}</Label><Input value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Employee ID")}</Label><Input value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Manager")}</Label><Input value={f.manager} onChange={(e) => setF({ ...f, manager: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Joining date")}</Label><Input value={f.joiningDate} onChange={(e) => setF({ ...f, joiningDate: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Employment type")}</Label><Input value={f.employmentType} onChange={(e) => setF({ ...f, employmentType: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Work status")}</Label><Input value={f.workStatus} onChange={(e) => setF({ ...f, workStatus: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Company")}</Label><Input value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Email")}</Label><Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="mt-1" /></div>
          <div><Label>{t("Phone")}</Label><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className="mt-1" /></div>
          <div className="sm:col-span-2"><Label>{t("Career summary")}</Label><Textarea value={f.careerSummary} onChange={(e) => setF({ ...f, careerSummary: e.target.value })} rows={3} className="mt-1" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const EditCertMetaDialog = ({ name, trigger }: { name: string; trigger: ReactNode }) => {
  const t = useT();
  const { certMeta, setCertMeta } = useApp();
  const [open, setOpen] = useState(false);
  const existing = certMeta[name] || { org: "", issued: "", credId: "", url: "" };
  const [f, setF] = useState(existing);
  const submit = () => { setCertMeta(name, f); toast.success(t("Certification details saved")); setOpen(false); };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setF(certMeta[name] || { org: "", issued: "", credId: "", url: "" }); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("Issuing organization")}</Label><Input value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} placeholder={t("Amazon Web Services")} className="mt-1" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("Issue date")}</Label><Input value={f.issued} onChange={(e) => setF({ ...f, issued: e.target.value })} placeholder={t("Mar 2026")} className="mt-1" /></div>
            <div><Label>{t("Credential ID")}</Label><Input value={f.credId} onChange={(e) => setF({ ...f, credId: e.target.value })} className="mt-1" /></div>
          </div>
          <div><Label>{t("Credential URL")}</Label><Input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder={t("https://verify...")} className="mt-1" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
          <Button onClick={submit}>{t("Save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
