import { useMemo } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search as SearchIcon } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { JobCard } from "@/components/jobs/JobCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";

const people = [
  { name: "Sarah Chen", role: "Recruiter at Acme Studios" },
  { name: "Marcus Reed", role: "Engineering Manager · Vertex Cloud" },
  { name: "Priya Patel", role: "UX Designer · Quanta Labs" },
  { name: "Jordan Blake", role: "Junior Dev at Nimbus Analytics" },
  { name: "Aisha Khan", role: "Data Analyst · Helix Media" },
  { name: "Diego Rivera", role: "Product Manager · Orbit Apps" },
];

const Search = () => {
  const t = useT();
  const [params] = useSearchParams();
  const q = params.get("q") || "";
  const { jobs } = useApp();

  const matchedJobs = useMemo(
    () =>
      jobs.filter((j) => !q || (j.title + j.company + j.skills.join(" ") + j.location).toLowerCase().includes(q.toLowerCase())),
    [jobs, q],
  );
  const matchedPeople = useMemo(
    () => people.filter((p) => !q || (p.name + p.role).toLowerCase().includes(q.toLowerCase())),
    [q],
  );

  return (
    <AppLayout right={false}>
      <div className="space-y-4">
        <div className="card-elevated p-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold"><SearchIcon className="h-6 w-6 text-primary" />{t("Results for")} "{q}"</h1>
          <p className="mt-1 text-sm text-muted-foreground">{matchedJobs.length} {t("jobs")} · {matchedPeople.length} {t("people")}</p>
        </div>

        {matchedJobs.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold uppercase text-muted-foreground">{t("Jobs")}</h2>
            <div className="space-y-3">{matchedJobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
          </section>
        )}

        {matchedPeople.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold uppercase text-muted-foreground">{t("People")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {matchedPeople.map((p) => (
                <Link to="/network" key={p.name} className="card-elevated hover-lift flex items-center gap-3 p-4">
                  <Avatar className="h-12 w-12"><AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${p.name}`} /><AvatarFallback>{p.name[0]}</AvatarFallback></Avatar>
                  <div className="min-w-0">
                    <p className="font-semibold">{p.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{p.role}</p>
                  </div>
                  <Button size="sm" variant="outline" className="ml-auto">{t("View")}</Button>
                </Link>
              ))}
            </div>
          </section>
        )}

        {matchedJobs.length === 0 && matchedPeople.length === 0 && (
          <div className="card-elevated p-12 text-center text-muted-foreground">{t("No results. Try a different keyword.")}</div>
        )}
      </div>
    </AppLayout>
  );
};

export default Search;
