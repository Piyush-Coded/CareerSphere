import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, ScrollText, X } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";
import { actionLabel, auditSummary } from "../utils";

const PAGE_SIZE = 20;

export function AdminAuditLogPage() {
  const [actionInput, setActionInput] = useState("");
  const [entityInput, setEntityInput] = useState("");
  const [applied, setApplied] = useState({ action: "", entityType: "" });
  const [page, setPage] = useState(1);

  const filters = {
    action: applied.action || undefined,
    entity_type: applied.entityType || undefined,
    page,
    size: PAGE_SIZE,
  };

  const auditQuery = useQuery({
    queryKey: adminKeys.audit(filters),
    queryFn: () => adminApi.auditLogs(filters),
  });

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setApplied({ action: actionInput.trim(), entityType: entityInput.trim() });
    setPage(1);
  }

  function clearFilters() {
    setActionInput("");
    setEntityInput("");
    setApplied({ action: "", entityType: "" });
    setPage(1);
  }

  const logs = auditQuery.data?.items ?? [];
  const hasFilters = Boolean(applied.action || applied.entityType);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="Every administrative and moderation action, with actor and entity traceability."
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
            onSubmit={applyFilters}
          >
            <div className="space-y-2">
              <Label htmlFor="audit-action">Action</Label>
              <Input
                id="audit-action"
                value={actionInput}
                onChange={(event) => setActionInput(event.target.value)}
                placeholder="e.g. admin.user_updated"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="audit-entity">Entity type</Label>
              <Input
                id="audit-entity"
                value={entityInput}
                onChange={(event) => setEntityInput(event.target.value)}
                placeholder="e.g. user, job, company"
              />
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" aria-hidden /> Filter
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={clearFilters}
              disabled={!hasFilters && !actionInput && !entityInput}
            >
              <X className="h-4 w-4" aria-hidden /> Clear
            </Button>
          </form>
        </CardContent>
      </Card>

      {auditQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : auditQuery.isError ? (
        <ErrorState
          title="Audit log unavailable"
          message={normalizeError(auditQuery.error).message}
          onRetry={() => void auditQuery.refetch()}
        />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={hasFilters ? "No audit entries match those filters" : "No audit entries yet"}
          description={
            hasFilters
              ? "Try a different action or entity type."
              : "Administrative actions such as verification and account changes will appear here."
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <Card key={log.id}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{actionLabel(log.action)}</p>
                    <Badge variant="secondary">{log.entity_type}</Badge>
                  </div>
                  <p className="break-words text-sm text-muted-foreground">{auditSummary(log)}</p>
                  <p className="text-xs text-muted-foreground">
                    Entity {log.entity_id}
                    {log.actor_id ? (
                      <>
                        {" · "}
                        <Link
                          to={`/admin/users/${log.actor_id}`}
                          className="font-medium text-foreground hover:underline"
                        >
                          Actor account
                        </Link>
                      </>
                    ) : (
                      " · System action"
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDateTime(log.created_at)}
                </span>
              </CardContent>
            </Card>
          ))}
          <Pagination
            page={auditQuery.data?.page ?? page}
            pages={auditQuery.data?.pages ?? 1}
            total={auditQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="entries"
          />
        </div>
      )}
    </div>
  );
}
