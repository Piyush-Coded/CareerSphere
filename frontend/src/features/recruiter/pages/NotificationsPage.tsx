import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BriefcaseBusiness,
  CheckCheck,
  CheckCircle2,
  Info,
  MessageSquareText,
  Trash2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { NotificationType } from "@/lib/api/types";
import { formatDateTime } from "@/lib/utils";
import { notificationsApi } from "@/features/student/api";
import { recruiterKeys } from "../api";
import { recruiterNotificationLink } from "../utils";

const PAGE_SIZE = 15;

const typeIcons: Record<NotificationType, typeof Bell> = {
  application: BriefcaseBusiness,
  status: CheckCircle2,
  interview: MessageSquareText,
  system: Info,
  job: BriefcaseBusiness,
};

export function RecruiterNotificationsPage() {
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const notificationsQuery = useQuery({
    queryKey: recruiterKeys.notifications(unreadOnly, page, PAGE_SIZE),
    queryFn: () => notificationsApi.list({ unreadOnly, page, size: PAGE_SIZE }),
  });

  const unreadQuery = useQuery({
    queryKey: recruiterKeys.unreadNotifications,
    queryFn: notificationsApi.unreadCount,
  });

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["recruiter", "notifications"] });
  }

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      invalidate();
      setPageError(null);
    },
    onError: (error) => setPageError(normalizeError(error).message),
  });

  const markAllRead = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: (result) => {
      invalidate();
      setNotice(result.message || "All notifications marked as read.");
    },
    onError: (error) => setPageError(normalizeError(error).message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => notificationsApi.remove(id),
    onSuccess: () => {
      invalidate();
      setNotice("Notification deleted.");
    },
  });

  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = unreadQuery.data ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="New applications, interview updates and platform messages for your recruiter account."
        actions={
          <Button
            variant="outline"
            disabled={unreadCount === 0}
            loading={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            <CheckCheck className="h-4 w-4" aria-hidden /> Mark all read
          </Button>
        }
      />

      {pageError ? <Alert>{pageError}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input"
              checked={unreadOnly}
              onChange={(event) => {
                setUnreadOnly(event.target.checked);
                setPage(1);
              }}
            />
            Unread only
          </label>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant={unreadCount ? "default" : "outline"}>{unreadCount} unread</Badge>
            {notificationsQuery.data ? (
              <span>{notificationsQuery.data.total} total</span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {notificationsQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
      ) : notificationsQuery.isError ? (
        <ErrorState
          title="Notifications unavailable"
          message={normalizeError(notificationsQuery.error).message}
          onRetry={() => void notificationsQuery.refetch()}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? "No unread notifications" : "You're all caught up"}
          description={
            unreadOnly
              ? "Switch off the unread filter to review earlier notifications."
              : "New applications and interview updates will appear here."
          }
        />
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => {
            const Icon = typeIcons[notification.type] ?? Bell;
            const link = recruiterNotificationLink(notification.link);
            return (
              <Card
                key={notification.id}
                className={notification.is_read ? undefined : "border-primary/30 bg-primary/[0.03]"}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <span
                      className={
                        notification.is_read
                          ? "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
                          : "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"
                      }
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">{notification.title}</p>
                        <Badge variant="outline">{notification.type}</Badge>
                        {!notification.is_read ? <Badge variant="default">New</Badge> : null}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {notification.message}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateTime(notification.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {link ? (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (!notification.is_read) markRead.mutate(notification.id);
                        }}
                      >
                        <Link to={link}>Open</Link>
                      </Button>
                    ) : null}
                    {!notification.is_read ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={markRead.isPending && markRead.variables === notification.id}
                        onClick={() => markRead.mutate(notification.id)}
                      >
                        Mark read
                      </Button>
                    ) : null}
                    <ConfirmDialog
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Delete notification">
                          <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
                        </Button>
                      }
                      title="Delete this notification?"
                      description="This only removes the notification from your inbox."
                      confirmLabel="Delete"
                      dangerous
                      onConfirm={() => remove.mutateAsync(notification.id)}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <Pagination
            page={notificationsQuery.data?.page ?? page}
            pages={notificationsQuery.data?.pages ?? 1}
            total={notificationsQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="notifications"
          />
        </div>
      )}
    </div>
  );
}
