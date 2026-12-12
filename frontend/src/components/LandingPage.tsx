import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock3,
  Code2,
  FileCode2,
  FlaskConical,
  GitBranch,
  Layers3,
  LoaderCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import type { BackendProjectSummary } from '../services/backendApi';

interface LandingPageProps {
  projects: BackendProjectSummary[];
  backendOnline: boolean;
  llmConfigured: boolean;
  llmProvider: string | null;
  isStarting: boolean;
  errorMessage: string | null;
  onCreateProject: (description: string) => Promise<void>;
  onOpenProject: (projectId: string) => void;
  onRefresh: () => void;
  onDemo: () => void;
}

const team = [
  { label: 'Requirements', icon: Search, color: 'text-blue-600 bg-blue-50' },
  { label: 'Architecture', icon: Layers3, color: 'text-violet-600 bg-violet-50' },
  { label: 'Development', icon: Code2, color: 'text-emerald-600 bg-emerald-50' },
  { label: 'Testing', icon: FlaskConical, color: 'text-amber-600 bg-amber-50' },
  { label: 'Code review', icon: ShieldCheck, color: 'text-indigo-600 bg-indigo-50' },
];

function statusText(status: string) {
  if (status === 'COMPLETED') return 'Completed';
  if (status === 'FAILED' || status === 'COMPLETED_WITH_ERRORS') return 'Needs attention';
  if (status.endsWith('_RUNNING') || status === 'INITIALIZED') return 'In progress';
  return status.replace(/_/g, ' ').toLowerCase();
}

export function LandingPage({
  projects,
  backendOnline,
  llmConfigured,
  llmProvider,
  isStarting,
  errorMessage,
  onCreateProject,
  onOpenProject,
  onRefresh,
  onDemo,
}: LandingPageProps) {
  const [description, setDescription] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!description.trim()) return;
    setSubmitError(null);
    try {
      await onCreateProject(description.trim());
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error));
    }
  };

  const combinedError = submitError || errorMessage;

  return (
    <div className="min-h-screen overflow-y-auto bg-[#f7f8fc] text-slate-900">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <Sparkles size={20} />
          </div>
          <div>
            <p className="font-bold tracking-tight">DevFlow AI</p>
            <p className="text-xs text-slate-500">Multi-agent engineering workspace</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm">
          <span className={`h-2 w-2 rounded-full ${backendOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          {backendOnline ? 'Backend connected' : 'Backend offline'}
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-10 px-6 pb-12 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:px-10 lg:pt-14">
        <section>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
            <WandSparkles size={14} />
            Describe it. Your team builds it.
          </div>
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Turn your idea into a
            <span className="block text-indigo-600">working project.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
            Give your engineering team a goal. Watch requirements, architecture,
            coding, testing, and review move together in one live workspace.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-200/60">
            <label htmlFor="project-description" className="sr-only">Describe your project</label>
            <textarea
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              maxLength={20_000}
              placeholder="What should your team build? Include the features, users, and any technology preferences..."
              className="w-full resize-y rounded-xl border-0 bg-transparent px-3 py-2 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400 focus:ring-0"
              required
            />
            {combinedError && (
              <p role="alert" className="mx-3 mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {combinedError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-2 pt-3">
              <span className="text-xs text-slate-400">Be specific; you can add tasks again later.</span>
              <button
                type="submit"
                disabled={isStarting || !description.trim() || !backendOnline}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isStarting ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
                Create project
                {!isStarting && <ArrowRight size={15} />}
              </button>
            </div>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
            {backendOnline ? (
              <span className="inline-flex items-center gap-1.5">
                {llmConfigured ? (
                  <><CheckCircle2 size={14} className="text-emerald-600" /> {llmProvider} model configured</>
                ) : (
                  <><Bot size={14} className="text-amber-600" /> Add an OpenAI or Gemini API key in `.env` for real model output</>
                )}
              </span>
            ) : (
              <span>Start the FastAPI backend to create and reopen live projects.</span>
            )}
            <button type="button" onClick={onDemo} className="font-semibold text-indigo-600 hover:text-indigo-800">
              Open dashboard demo
            </button>
          </div>

          <div className="mt-12">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Your AI engineering team</h2>
                <p className="mt-1 text-xs text-slate-500">Five focused agents, coordinated through one workflow.</p>
              </div>
              <GitBranch size={18} className="text-slate-400" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {team.map(({ label, icon: Icon, color }) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-white p-3">
                  <span className={`mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg ${color}`}>
                    <Icon size={16} />
                  </span>
                  <p className="text-xs font-semibold text-slate-700">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lg:pt-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold tracking-tight">Recent projects</h2>
                <p className="mt-1 text-xs text-slate-500">Pick up where your team left off.</p>
              </div>
              <button
                onClick={onRefresh}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                title="Refresh project list"
                type="button"
              >
                <Clock3 size={17} />
              </button>
            </div>

            {projects.length ? (
              <div className="mt-5 space-y-2">
                {projects.map((project) => (
                  <button
                    key={project.project_id}
                    onClick={() => onOpenProject(project.project_id)}
                    className="group flex w-full items-center gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:border-indigo-200 hover:bg-indigo-50/40"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700">
                      <FileCode2 size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-800">{project.project_name}</span>
                      <span className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                        <span className={`h-1.5 w-1.5 rounded-full ${
                          project.status === 'COMPLETED' ? 'bg-emerald-500'
                            : project.status === 'FAILED' || project.status === 'COMPLETED_WITH_ERRORS' ? 'bg-red-500'
                              : 'bg-blue-500'
                        }`} />
                        {statusText(project.status)}
                        <span>·</span>
                        {project.generated_file_count} files
                      </span>
                    </span>
                    <ArrowRight size={16} className="shrink-0 text-slate-300 group-hover:text-indigo-600" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-5 flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
                  <Plus size={21} />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-700">Your projects will show up here</p>
                <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                  Start with a project description. The workspace saves progress and generated files so you can return later.
                </p>
              </div>
            )}

            <div className="mt-5 rounded-xl bg-slate-900 p-4 text-white">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bot size={17} className="text-indigo-300" />
                From idea to reviewed code
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-300">
                Explore agent updates, tests, review notes, and the actual generated source in your project dashboard.
              </p>
              <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-300">
                <CheckCircle2 size={14} className="text-emerald-400" />
                Follow-up tasks keep working in the same project
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Sparkles size={13} />
            AI output still needs human review before production use.
          </div>
        </section>
      </main>
    </div>
  );
}
