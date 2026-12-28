import { PageHero } from '@/components/ui/PageHero'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Play, Rocket, Save, Upload } from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { Button } from '@/components/ui/button'
import {
  loadDraftFromServer,
  prepareTestRun,
  publishFromStudio,
  saveDraftToServer,
  TestPrepareError,
} from '@/features/agent-builder/api/builderSync'
import { DEFAULT_AGENT_DRAFT } from '@/features/agent-builder/data/builderMockData'
import { AgentTestingPanel } from '@/features/agent-builder/components/AgentTestingPanel'
import { CreationStepper } from '@/features/agent-builder/components/CreationStepper'
import { AgentRunDiagram } from '@/features/agent-builder/components/AgentRunDiagram'
import { StudioModeSwitch } from '@/features/agent-builder/components/StudioModeSwitch'
import { validateStep } from '@/features/agent-builder/schemas/builderSchemas'
import { AgentSetupStep } from '@/features/agent-builder/steps/AgentSetupStep'
import { BasicInformationStep } from '@/features/agent-builder/steps/BasicInformationStep'
import { PricingPublishStep } from '@/features/agent-builder/steps/PricingPublishStep'
import { ToolsIntegrationStep } from '@/features/agent-builder/steps/ToolsIntegrationStep'
import { WorkflowBuilderStep } from '@/features/agent-builder/steps/WorkflowBuilderStep'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import type {
  AgentCategoryOption,
  BuilderStep,
} from '@/features/agent-builder/types/builderTypes'
import {
  agentsApi,
  describeApiError,
  isLiveAgentId,
  type AgentCategory,
} from '@/features/agents/api/agentsApi'
import { useMyAgentsStore } from '@/features/agents/store/useMyAgentsStore'
import { cn } from '@/lib/utils'

export function AgentBuilderPage() {
  const currentStep = useAgentBuilderStore((s) => s.currentStep)
  const completedSteps = useAgentBuilderStore((s) => s.completedSteps)
  const draft = useAgentBuilderStore((s) => s.draft)
  const setStep = useAgentBuilderStore((s) => s.setStep)
  const markStepCompleted = useAgentBuilderStore((s) => s.markStepCompleted)
  const loadSavedDraft = useAgentBuilderStore((s) => s.loadSavedDraft)
  const hasSavedDraft = useAgentBuilderStore((s) => s.hasSavedDraft)
  const lastSavedAt = useAgentBuilderStore((s) => s.lastSavedAt)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { id: routeId } = useParams<{ id: string }>()
  const updateDraft = useAgentBuilderStore((s) => s.updateDraft)
  const setPublishedDemo = useAgentBuilderStore((s) => s.setPublishedDemo)
  const liveAgentId = useAgentBuilderStore((s) => s.liveAgentId)
  const liveAgentStatus = useAgentBuilderStore((s) => s.liveAgentStatus)
  const setLiveAgent = useAgentBuilderStore((s) => s.setLiveAgent)
  const loadServerDraft = useAgentBuilderStore((s) => s.loadServerDraft)
  const setPublishedVersion = useAgentBuilderStore((s) => s.setPublishedVersion)
  const clearLocalDraft = useAgentBuilderStore((s) => s.clearLocalDraft)

  const [validationError, setValidationError] = useState<string | null>(null)
  const [statusToast, setStatusToast] = useState<string | null>(null)
  const [errorToast, setErrorToast] = useState<string | null>(null)
  const [categories, setCategories] = useState<AgentCategory[]>([])
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  // Which server agent failed to load, so loading is derived rather than stored.
  const [loadFailedFor, setLoadFailedFor] = useState<string | null>(null)
  // The agent to edit comes from the path (/dev/agents/:id); ?edit= is the older form.
  const editParam = searchParams.get('edit') ?? (routeId && routeId !== 'new' ? routeId : null)
  const loadingAgent =
    isLiveAgentId(editParam) && liveAgentId !== editParam && loadFailedFor !== editParam

  useEffect(() => {
    let cancelled = false
    agentsApi
      .listCategories()
      .then(({ categories: list }) => {
        if (!cancelled) setCategories(list)
      })
      .catch(() => {
        // Saving still works; the server reports a missing category on publish.
      })
    return () => {
      cancelled = true
    }
  }, [])
  const [mobilePanel, setMobilePanel] = useState<'form' | 'workflow' | 'test'>(
    'form'
  )

  useEffect(() => {
    const editId = editParam
    if (!editId) {
      // A fresh "Create Agent" visit must not keep writing to a previous server agent.
      if (useAgentBuilderStore.getState().liveAgentId) {
        useAgentBuilderStore.setState({
          draft: DEFAULT_AGENT_DRAFT,
          liveAgentId: null,
          liveAgentStatus: null,
          publishedVersion: null,
          isPublishedDemo: false,
          currentStep: 1,
          completedSteps: [],
        })
      }
      return
    }
    if (isLiveAgentId(editId)) {
      if (useAgentBuilderStore.getState().liveAgentId === editId) return
      let cancelled = false
      loadDraftFromServer(editId)
        .then(({ agent, draft: loaded }) => {
          if (cancelled) return
          loadServerDraft(loaded, agent.id, agent.status)
          setStatusToast(
            agent.permissions.canEdit
              ? `Loaded "${agent.name}" from the server for editing.`
              : `"${agent.name}" is read-only for you; changes cannot be saved.`
          )
        })
        .catch((err: unknown) => {
          if (cancelled) return
          setLoadFailedFor(editId)
          setErrorToast(describeApiError(err, 'Could not load this agent.'))
        })
      return () => {
        cancelled = true
      }
    }
    const target = useMyAgentsStore
      .getState()
      .demoAgents.find((a) => a.id === editId)
    if (!target) return

    const validCategories: AgentCategoryOption[] = [
      'Coding',
      'Research',
      'Business',
      'Finance',
      'Marketing',
      'Productivity',
      'Education',
      'Other',
    ]
    const mappedCategory: AgentCategoryOption = validCategories.includes(
      target.category as AgentCategoryOption
    )
      ? (target.category as AgentCategoryOption)
      : 'Other'

    updateDraft({
      name: target.name,
      shortDescription: target.description,
      fullDescription: target.description,
      category: mappedCategory,
      tags: [target.category, target.version],
    })
    setStep(1)
    setStatusToast(`Loaded "${target.name}" (${target.version}) for editing (Demo).`)
  }, [editParam, setStep, updateDraft, loadServerDraft])

  const handleNext = () => {
    const err = validateStep(currentStep, draft)
    if (err) {
      setValidationError(err)
      return
    }
    setValidationError(null)
    markStepCompleted(currentStep)
    if (currentStep < 5) {
      setStep((currentStep + 1) as BuilderStep)
    }
  }

  const handlePrev = () => {
    setValidationError(null)
    if (currentStep > 1) {
      setStep((currentStep - 1) as BuilderStep)
    }
  }

  const handleSelectStep = (target: BuilderStep) => {
    if (target <= currentStep) {
      setValidationError(null)
      setStep(target)
      return
    }
    const err = validateStep(currentStep, draft)
    if (err) {
      setValidationError(err)
      return
    }
    setValidationError(null)
    markStepCompleted(currentStep)
    setStep(target)
  }

  // Drafts are saved on the server only: configuration and prompts never go to localStorage.
  const handleSaveDraft = async () => {
    if (saving || publishing) return
    setSaving(true)
    setErrorToast(null)
    try {
      const { agent, created } = await saveDraftToServer(liveAgentId, draft, categories)
      setLiveAgent(agent.id, agent.status)
      clearLocalDraft()
      if (created) navigate(`/dev/agents/${agent.id}`, { replace: true })
      setStatusToast(
        created
          ? `Saved "${agent.name}" to your account as a private ${agent.status} agent.`
          : `Saved changes to "${agent.name}" (${agent.status}).`
      )
    } catch (err) {
      setErrorToast(describeApiError(err, 'Could not save the draft.'))
    } finally {
      setSaving(false)
    }
  }

  /** Imports a draft saved in this browser by an earlier version of the studio. */
  const handleLoadDraft = () => {
    const loaded = loadSavedDraft()
    if (loaded) {
      setStatusToast('Browser draft imported. Save it to store it on the server; the browser copy is then removed.')
    }
  }

  /** Stores the draft for a real test run; returns null after explaining what is missing. */
  const prepareTest = async () => {
    const step = ([1, 2] as const).find((n) => validateStep(n, draft))
    if (step) {
      setValidationError(validateStep(step, draft))
      setStep(step)
      setMobilePanel('form')
      return null
    }
    setValidationError(null)
    setErrorToast(null)
    const bind = (agent: { id: string; status: string }) => {
      // The address stays as it is: changing it would restart the page mid-test.
      setLiveAgent(agent.id, agent.status)
      clearLocalDraft()
    }
    try {
      const { agentId, versionId, created } = await prepareTestRun(liveAgentId, draft, categories)
      if (created) bind(created)
      return { agentId, versionId }
    } catch (err) {
      if (err instanceof TestPrepareError) bind(err.agent)
      setErrorToast(describeApiError(err, 'Could not save the draft for testing.'))
      return null
    }
  }

  const handleHeaderTest = () => {
    setMobilePanel('test')
    requestAnimationFrame(() => {
      const input = document.getElementById('studio-test-input')
      input?.scrollIntoView({ block: 'center' })
      input?.focus({ preventScroll: true })
    })
  }

  const handlePublishDemo = async () => {
    if (saving || publishing) return
    const err = validateStep(5, draft)
    if (err) {
      setValidationError(err)
      setStep(5)
      return
    }
    setValidationError(null)
    setErrorToast(null)
    setPublishing(true)
    try {
      const wasNew = !liveAgentId
      const { agent, versionNumber } = await publishFromStudio(liveAgentId, draft, categories)
      setLiveAgent(agent.id, agent.status)
      setPublishedVersion(versionNumber)
      clearLocalDraft()
      if (wasNew) navigate(`/dev/agents/${agent.id}`, { replace: true })
      markStepCompleted(5)
      setPublishedDemo(true)
      setStep(5)
      setMobilePanel('form')
      setStatusToast(
        `Published "${agent.name}" v${versionNumber}. It is listed in the marketplace; nothing was deployed or run.`
      )
    } catch (e) {
      setErrorToast(describeApiError(e, 'Could not publish the agent.'))
      setStep(5)
      setMobilePanel('form')
    } finally {
      setPublishing(false)
    }
  }

  return (
    <DeveloperLayout
      mobileTitle="Create a New AI Agent"
      mobileSubtitle="AI Agent Creation Studio"
    >
      {/* Breadcrumb + Header */}
      <div className="space-y-4">

        <PageHero
          art="studio"
          title={liveAgentId ? 'Edit agent' : 'Build an agent'}
          description="Give it a job, a model and only the tools it needs. Test it, then publish it to the marketplace."
        >
            {hasSavedDraft && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLoadDraft}
                className="h-9 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Browser Draft
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleSaveDraft()}
              disabled={saving || publishing || loadingAgent}
              className="h-9 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving…' : liveAgentId ? 'Save Changes' : 'Save Draft'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleHeaderTest}
              className="h-9 text-xs"
            >
              <Play className="h-3.5 w-3.5" />
              Test agent
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handlePublishDemo()}
              disabled={saving || publishing || loadingAgent}
              className="h-9 bg-gradient-to-r from-forge to-forge-deep text-xs"
            >
              <Rocket className="h-3.5 w-3.5" />
              {publishing ? 'Publishing…' : 'Publish Agent'}
            </Button>
        </PageHero>

        <p className="text-xs text-slate-500">
          {loadingAgent
            ? 'Loading agent from the server…'
            : liveAgentId
              ? `Editing a server agent (${liveAgentStatus ?? 'draft'}). Saving updates it on the server; nothing is stored in this browser.`
              : 'New agent: Save Draft creates it on the server as a private draft. Nothing is stored in this browser.'}
        </p>

        {errorToast && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700"
          >
            <span>{errorToast}</span>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {(statusToast || lastSavedAt) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2 text-xs text-slate-700">
            <span>
              {statusToast ?? `Draft saved at ${lastSavedAt}`}
              {lastSavedAt && statusToast ? ` (${lastSavedAt})` : ''}
            </span>
            {statusToast && (
              <button
                type="button"
                onClick={() => setStatusToast(null)}
                className="font-semibold text-forge cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        {!liveAgentId && <StudioModeSwitch mode="agent" />}

        {/* 5-Step Creation Stepper */}
        <CreationStepper
          currentStep={currentStep}
          completedSteps={completedSteps}
          onSelectStep={handleSelectStep}
        />
      </div>

      {/* Mobile / Tablet Panel Switcher (< xl) */}
      <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1 xl:hidden">
        {(
          [
            { id: 'form', label: `Step ${currentStep} Config` },
            { id: 'workflow', label: 'How it runs' },
            { id: 'test', label: 'Test' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePanel(tab.id)}
            className={cn(
              'flex-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
              mobilePanel === tab.id
                ? 'bg-forge text-on-primary'
                : 'text-slate-600 hover:bg-slate-50'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3-Panel Creation Studio Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
        {/* Left Panel: Current Step Form */}
        <div
          className={cn(
            'rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card sm:p-5 xl:col-span-4 xl:block',
            mobilePanel === 'form' ? 'block' : 'hidden'
          )}
        >
          {currentStep === 1 && (
            <BasicInformationStep
              showTemplates={!liveAgentId}
              validationError={validationError}
              onNext={handleNext}
            />
          )}
          {currentStep === 2 && (
            <AgentSetupStep
              validationError={validationError}
              onPrev={handlePrev}
              onNext={handleNext}
            />
          )}
          {currentStep === 3 && (
            <ToolsIntegrationStep onPrev={handlePrev} onNext={handleNext} />
          )}
          {currentStep === 4 && (
            <WorkflowBuilderStep
              validationError={validationError}
              onPrev={handlePrev}
              onNext={handleNext}
              onEdit={handleSelectStep}
            />
          )}
          {currentStep === 5 && (
            <PricingPublishStep
              validationError={validationError}
              onPrev={handlePrev}
              onPublishDemo={() => void handlePublishDemo()}
              publishing={publishing}
            />
          )}
        </div>

        {/* Center Panel: how a run of this agent goes */}
        <div
          className={cn(
            'min-w-0 xl:col-span-5 xl:block',
            mobilePanel === 'workflow' ? 'block' : 'hidden'
          )}
        >
          <AgentRunDiagram onEdit={handleSelectStep} agentId={liveAgentId} />
        </div>

        {/* Right Panel: Live Agent Testing Chat */}
        <div
          className={cn(
            'min-w-0 xl:col-span-3 xl:block',
            mobilePanel === 'test' ? 'block' : 'hidden'
          )}
        >
          <AgentTestingPanel prepare={prepareTest} />
        </div>
      </div>

    </DeveloperLayout>
  )
}
