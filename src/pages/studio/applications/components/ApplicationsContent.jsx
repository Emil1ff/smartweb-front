import { PageState } from "@/components/ui/PageState";
import { SystemCard } from "./SystemCard";

export function ApplicationsContent({
  canonicalApplicationId,
  canCreate,
  error,
  items,
  mutationStatus,
  onCreate,
  onOpen,
  onReload,
  onRemove,
  status,
}) {
  if (status === "loading" && items.length === 0)
    return <PageState type="loading" title="Sistem yüklənir" />;

  if (status === "failed" && items.length === 0)
    return (
      <PageState
        actionLabel="Yenidən yoxla"
        description={error?.message}
        onAction={onReload}
        title="Sistem alınmadı"
        type="error"
      />
    );

  if (items.length === 0)
    return (
      <PageState
        actionLabel={canCreate ? "Əsas sistemi qur" : undefined}
        description={
          canCreate
            ? "Workspace mövcuddur, lakin onun vahid dashboard sistemi hələ yaradılmayıb."
            : "Workspace məlumatı hazır olduqdan sonra əsas sistem qurula bilər."
        }
        onAction={onCreate}
        title="Sistem quraşdırılmayıb"
        type="empty"
      />
    );

  return (
    <section className="space-y-5">
      {items.map((application, index) => (
        <SystemCard
          application={application}
          disabled={mutationStatus === "loading"}
          key={application.id}
          legacy={application.isCanonical === false}
          onOpen={() => onOpen(application)}
          onRemove={() => onRemove(application)}
          primary={
            application.id === canonicalApplicationId ||
            (!canonicalApplicationId &&
              application.isCanonical !== false &&
              index === 0)
          }
        />
      ))}
    </section>
  );
}
