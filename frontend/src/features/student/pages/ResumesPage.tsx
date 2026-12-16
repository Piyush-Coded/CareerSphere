import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, RefreshCw, Sparkles, Star, Trash2, Upload, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
import { ResumeStatusBadge } from "@/components/data/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { MAX_RESUME_MB, formatBytes, saveBlob, validateResumeFile } from "@/lib/files";
import type { Resume, ResumeAnalysis } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";
import { resumesApi, studentKeys } from "../api";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";

function AnalysisDialog({
  analysis,
  filename,
  open,
  onOpenChange,
}: {
  analysis: ResumeAnalysis | null;
  filename: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Resume analysis</DialogTitle>
          <DialogDescription>
            {filename}
            {analysis?.provider ? ` · ${analysis.provider}` : ""}
          </DialogDescription>
        </DialogHeader>
        {analysis ? (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Overall", value: analysis.overall_score },
                { label: "ATS", value: analysis.ats_score },
                { label: "Keyword match", value: analysis.keyword_match_score },
                { label: "Completeness", value: analysis.completeness_score },
                { label: "Impact", value: analysis.impact_score },
              ].map((score) => (
                <div key={score.label} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{score.label}</span>
                    <span className="font-semibold">{score.value.toFixed(0)}/100</span>
                  </div>
                  <Progress className="mt-2" value={score.value} label={`${score.label} score`} />
                </div>
              ))}
            </div>
            <div>
              <h3 className="text-sm font-semibold">Summary</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {analysis.summary}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { title: "Strengths", items: analysis.strengths },
                { title: "Weaknesses", items: analysis.weaknesses },
                { title: "Suggestions", items: analysis.suggestions },
              ].map((group) => (
                <div key={group.title}>
                  <h3 className="text-sm font-semibold">{group.title}</h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                    {group.items.length ? (
                      group.items.map((item) => <li key={item}>{item}</li>)
                    ) : (
                      <li>None</li>
                    )}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function ResumesPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [syncSkillsOnUpload, setSyncSkillsOnUpload] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [analysisDialog, setAnalysisDialog] = useState<{
    open: boolean;
    analysis: ResumeAnalysis | null;
    filename: string;
  }>({ open: false, analysis: null, filename: "" });
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);

  const resumesQuery = useQuery({ queryKey: studentKeys.resumes, queryFn: resumesApi.list });

  function invalidateResumeData() {
    void queryClient.invalidateQueries({ queryKey: studentKeys.resumes });
    void queryClient.invalidateQueries({ queryKey: studentKeys.profile });
    void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
  }

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("Choose a file first");
      return resumesApi.upload(file, { syncSkills: syncSkillsOnUpload });
    },
    onSuccess: (resume) => {
      invalidateResumeData();
      setFile(null);
      setFileError(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNotice(
        resume.status === "parsed"
          ? `${resume.filename} uploaded and parsed successfully.`
          : `${resume.filename} uploaded. Parsing ${resume.status === "failed" ? "failed — try re-parsing." : "is in progress."}`,
      );
      setPageError(null);
    },
    onError: (error) => {
      setNotice(null);
      setPageError(normalizeError(error).message);
    },
  });

  const downloadMutation = useMutation({
    mutationFn: (resume: Resume) => resumesApi.download(resume.id),
    onSuccess: ({ blob, filename }) => {
      saveBlob(blob, filename);
      setPageError(null);
    },
    onError: (error) => setPageError(normalizeError(error).message),
  });

  const primaryMutation = useMutation({
    mutationFn: (id: string) => resumesApi.setPrimary(id),
    onSuccess: () => {
      invalidateResumeData();
      setNotice("Primary resume updated.");
    },
    onError: (error) => setPageError(normalizeError(error).message),
  });

  const parseMutation = useMutation({
    mutationFn: (id: string) => resumesApi.parse(id),
    onSuccess: () => {
      invalidateResumeData();
      setNotice("Resume re-parsed.");
    },
    onError: (error) => setPageError(normalizeError(error).message),
  });

  const syncMutation = useMutation({
    mutationFn: (id: string) => resumesApi.syncSkills(id),
    onSuccess: (result) => {
      invalidateResumeData();
      setNotice(result.message || "Skills imported from resume.");
    },
    onError: (error) => setPageError(normalizeError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => resumesApi.remove(id),
    onSuccess: () => {
      invalidateResumeData();
      setNotice("Resume deleted.");
    },
  });

  async function analyzeResume(resume: Resume) {
    setAnalyzingId(resume.id);
    setPageError(null);
    try {
      const analysis = await resumesApi.analyze(resume.id);
      setAnalysisDialog({ open: true, analysis, filename: resume.filename });
      void queryClient.invalidateQueries({ queryKey: studentKeys.resumeAnalyses(resume.id) });
    } catch (error) {
      setPageError(normalizeError(error).message);
    } finally {
      setAnalyzingId(null);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setNotice(null);
    setPageError(null);
    if (!selected) {
      setFile(null);
      setFileError(null);
      return;
    }
    const error = validateResumeFile(selected);
    setFileError(error);
    setFile(error ? null : selected);
  }

  if (resumesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-40" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }

  if (resumesQuery.isError) {
    return (
      <ErrorState
        title="Resumes unavailable"
        message={normalizeError(resumesQuery.error).message}
        onRetry={() => void resumesQuery.refetch()}
      />
    );
  }

  const resumes = resumesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resumes"
        description="Upload, review and manage the documents recruiters receive with your applications."
      />

      {pageError ? <Alert>{pageError}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Upload a resume</CardTitle>
          <p className="text-sm text-muted-foreground">
            PDF, DOCX, TXT or MD · up to {MAX_RESUME_MB} MB. Text is parsed automatically so your
            profile skills can stay in sync.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-dashed border-border bg-muted/30 p-5">
            <label
              htmlFor="resume-file"
              className="flex cursor-pointer flex-col items-center gap-2 text-center"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <Upload className="h-5 w-5" aria-hidden />
              </span>
              <span className="text-sm font-medium">Choose a resume file</span>
              <span className="text-xs text-muted-foreground">
                {file ? `${file.name} · ${formatBytes(file.size)}` : "No file selected"}
              </span>
              <input
                ref={fileInputRef}
                id="resume-file"
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
          </div>
          {fileError ? <Alert>{fileError}</Alert> : null}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input"
              checked={syncSkillsOnUpload}
              onChange={(event) => setSyncSkillsOnUpload(event.target.checked)}
            />
            Import skills found in the resume into my profile
          </label>
          <Button
            onClick={() => uploadMutation.mutate()}
            loading={uploadMutation.isPending}
            disabled={!file || Boolean(fileError)}
          >
            <Upload className="h-4 w-4" aria-hidden /> Upload resume
          </Button>
        </CardContent>
      </Card>

      {resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes yet"
          description="Upload your first resume to apply to jobs with a tailored document."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {resumes.map((resume) => (
            <Card key={resume.id}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="truncate">{resume.filename}</CardTitle>
                    {resume.is_primary ? <Badge variant="success">Primary</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatBytes(resume.size_bytes)} · uploaded {formatDate(resume.created_at)}
                  </p>
                </div>
                <ResumeStatusBadge status={resume.status} />
              </CardHeader>
              <CardContent className="space-y-4">
                {resume.status === "failed" ? (
                  <Alert>Parsing failed for this file. Re-parse it, or upload a new copy.</Alert>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    loading={
                      downloadMutation.isPending && downloadMutation.variables?.id === resume.id
                    }
                    onClick={() => downloadMutation.mutate(resume)}
                  >
                    <Download className="h-4 w-4" aria-hidden /> Download
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={analyzingId === resume.id}
                    onClick={() => void analyzeResume(resume)}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden /> Analyze
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={parseMutation.isPending && parseMutation.variables === resume.id}
                    onClick={() => parseMutation.mutate(resume.id)}
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden /> Re-parse
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={syncMutation.isPending && syncMutation.variables === resume.id}
                    onClick={() => syncMutation.mutate(resume.id)}
                  >
                    <Wand2 className="h-4 w-4" aria-hidden /> Sync skills
                  </Button>
                  {!resume.is_primary ? (
                    <Button
                      variant="outline"
                      size="sm"
                      loading={primaryMutation.isPending && primaryMutation.variables === resume.id}
                      onClick={() => primaryMutation.mutate(resume.id)}
                    >
                      <Star className="h-4 w-4" aria-hidden /> Set primary
                    </Button>
                  ) : null}
                  <ConfirmDialog
                    trigger={
                      <Button variant="outline" size="sm">
                        <Trash2 className="h-4 w-4 text-destructive" aria-hidden /> Delete
                      </Button>
                    }
                    title="Delete this resume?"
                    description="Existing applications keep their snapshot, but this file will no longer be available to download or attach."
                    confirmLabel="Delete resume"
                    dangerous
                    onConfirm={() => deleteMutation.mutateAsync(resume.id)}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AnalysisDialog
        analysis={analysisDialog.analysis}
        filename={analysisDialog.filename}
        open={analysisDialog.open}
        onOpenChange={(open) => setAnalysisDialog((current) => ({ ...current, open }))}
      />
    </div>
  );
}
