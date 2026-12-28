import { brand } from '@/config/brand'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, SearchX } from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { AgentConfirmationModal } from '@/features/agents/components/AgentConfirmationModal'
import { AgentDetailsDrawer } from '@/features/agents/components/AgentDetailsDrawer'
import { AgentGrid } from '@/features/agents/components/AgentGrid'
import { AgentInsights } from '@/features/agents/components/AgentInsights'
import { AgentPagination } from '@/features/agents/components/AgentPagination'
import { AgentQuickCards } from '@/features/agents/components/AgentQuickCards'
import { AgentSearchFilters } from '@/features/agents/components/AgentSearchFilters'
import { AgentStats } from '@/features/agents/components/AgentStats'
import {
  AgentStatusTabs,
  type StatusTabValue,
} from '@/features/agents/components/AgentStatusTabs'
import { AgentTable } from '@/features/agents/components/AgentTable'
import { BulkActions } from '@/features/agents/components/BulkActions'
import { MyAgentsHeader } from '@/features/agents/components/MyAgentsHeader'
import {
  useMyAgentsStore,
  type LiveAgentAction,
} from '@/features/agents/store/useMyAgentsStore'
import type {
  AgentSortOption,
  ManagedAgentRecord,
} from '@/features/agents/types/agentManagementTypes'

type PendingConfirmAction =
  | {
      kind: 'single-status'
      agent: ManagedAgentRecord
      nextStatus: 'Published' | 'Unpublished' | 'Archived'
    }
  | {
      kind: 'single-delete'
      agent: ManagedAgentRecord
    }
  | {
      kind: 'bulk-status'
      ids: string[]
      nextStatus: 'Published' | 'Unpublished' | 'Archived'
    }
  | {
      kind: 'bulk-delete'
      ids: string[]
    }

export function MyAgentsPage() {
  const agents = useMyAgentsStore((s) => s.agents)
  const selectInsightsAgent = useMyAgentsStore((s) => s.selectInsightsAgent)
  const duplicateAgent = useMyAgentsStore((s) => s.duplicateAgent)
  const updateAgentStatus = useMyAgentsStore((s) => s.updateAgentStatus)
  const deleteAgent = useMyAgentsStore((s) => s.deleteAgent)
  const bulkUpdateStatus = useMyAgentsStore((s) => s.bulkUpdateStatus)
  const bulkDeleteAgents = useMyAgentsStore((s) => s.bulkDeleteAgents)
  const mode = useMyAgentsStore((s) => s.mode)
  const setMode = useMyAgentsStore((s) => s.setMode)
  const liveStatus = useMyAgentsStore((s) => s.liveStatus)
  const liveError = useMyAgentsStore((s) => s.liveError)
  const loadLive = useMyAgentsStore((s) => s.loadLive)
  const runLiveAction = useMyAgentsStore((s) => s.runLiveAction)
  const runLiveBulk = useMyAgentsStore((s) => s.runLiveBulk)
  const duplicateLive = useMyAgentsStore((s) => s.duplicateLive)
  const isLive = mode === 'live'

  const [activeTab, setActiveTab] = useState<StatusTabValue>('All')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')
  const [searchQuery, setSearchQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [sortBy, setSortBy] = useState<AgentSortOption>('updated')

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [drawerAgent, setDrawerAgent] = useState<ManagedAgentRecord | null>(null)
  const [pendingConfirm, setPendingConfirm] =
    useState<PendingConfirmAction | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState(false)

  useEffect(() => {
    if (!feedbackMessage) return
    const timer = window.setTimeout(() => setFeedbackMessage(null), 4000)
    return () => window.clearTimeout(timer)
  }, [feedbackMessage])

  // Live data is fetched on entry and never cached in the browser.
  useEffect(() => {
    if (isLive && liveStatus === 'idle') void loadLive()
  }, [isLive, liveStatus, loadLive])

  const switchMode = (next: 'live' | 'demo') => {
    setMode(next)
    setSelectedIds([])
    setCurrentPage(1)
    setFeedbackMessage(null)
    setErrorMessage(null)
    setDrawerAgent(null)
  }

  const filteredAgents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    const list = agents.filter((agent) => {
      if (activeTab !== 'All' && agent.status !== activeTab) return false
      if (statusFilter !== 'All' && agent.status !== statusFilter) return false
      if (categoryFilter !== 'All' && agent.category !== categoryFilter) {
        return false
      }
      if (query) {
        const matchesName = agent.name.toLowerCase().includes(query)
        const matchesDesc = agent.description.toLowerCase().includes(query)
        const matchesCat = agent.category.toLowerCase().includes(query)
        if (!matchesName && !matchesDesc && !matchesCat) return false
      }
      return true
    })

    const sorted = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name)
        case 'executions':
          return b.executions - a.executions
        case 'updated':
          return a.updatedOrder - b.updatedOrder
        case 'created':
          return a.createdOrder - b.createdOrder
        case 'earnings':
        default:
          return b.earningsAda - a.earningsAda
      }
    })

    return sorted
  }, [agents, activeTab, statusFilter, categoryFilter, searchQuery, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredAgents.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)

  const paginatedAgents = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredAgents.slice(start, start + pageSize)
  }, [filteredAgents, safePage, pageSize])

  const handleTabChange = (tab: StatusTabValue) => {
    setActiveTab(tab)
    setCurrentPage(1)
    setSelectedIds([])
  }

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleToggleSelectAll = () => {
    const pageIds = paginatedAgents.map((a) => a.id)
    const allSelected =
      pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id))
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)))
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
    }
  }

  const handleSelectRow = (agent: ManagedAgentRecord) => {
    selectInsightsAgent(agent.id)
  }

  const handleDuplicate = async (agent: ManagedAgentRecord) => {
    if (isLive) {
      setErrorMessage(null)
      const res = await duplicateLive(agent.id)
      if (res.ok) setFeedbackMessage(res.message)
      else setErrorMessage(res.message)
      return
    }
    const copy = duplicateAgent(agent.id)
    if (copy) {
      setFeedbackMessage(
        `Created local draft copy "${copy.name}" (${copy.version}).`
      )
    }
  }

  const handleResetFilters = () => {
    setActiveTab('All')
    setCategoryFilter('All')
    setStatusFilter('All')
    setSearchQuery('')
    setSortBy('updated')
    setCurrentPage(1)
  }

  const getConfirmCopy = (action: PendingConfirmAction | null) => {
    if (!action) {
      return {
        title: '',
        description: '',
        confirmLabel: 'Confirm',
        destructive: false,
      }
    }

    if (isLive) {
      const verb = (status: string) =>
        status === 'Published' ? 'Publish' : status === 'Unpublished' ? 'Unpublish' : 'Archive'
      const explain = (status: string) =>
        status === 'Published'
          ? 'Publishing lists the agent in the marketplace using its latest draft version. It does not deploy or run the agent. The server checks that required details are complete.'
          : status === 'Unpublished'
            ? 'The agent is removed from the marketplace. Reviews, favourites and versions are kept.'
            : 'Archived agents are hidden and locked from editing. This is the safe alternative to deleting an agent with history.'
      switch (action.kind) {
        case 'single-delete':
          return {
            title: `Permanently delete ${action.agent.name}?`,
            description:
              'This deletes the agent, its versions, tools, reviews and favourites from the server. It cannot be undone. Published agents, and agents with execution or payment history, cannot be deleted; archive them instead.',
            confirmLabel: 'Delete permanently',
            destructive: true,
          }
        case 'single-status':
          return {
            title: `${verb(action.nextStatus)} ${action.agent.name}?`,
            description: explain(action.nextStatus),
            confirmLabel: verb(action.nextStatus),
            destructive: action.nextStatus === 'Archived',
          }
        case 'bulk-delete':
          return {
            title: `Permanently delete ${action.ids.length} agents?`,
            description:
              'Each agent is deleted on the server if you are allowed to and it has no publishing or execution history blocking it. This cannot be undone.',
            confirmLabel: `Delete (${action.ids.length})`,
            destructive: true,
          }
        case 'bulk-status':
          return {
            title: `${verb(action.nextStatus)} ${action.ids.length} agents?`,
            description: `${explain(action.nextStatus)} Each agent is checked separately; failures are listed afterwards.`,
            confirmLabel: `${verb(action.nextStatus)} (${action.ids.length})`,
            destructive: action.nextStatus === 'Archived',
          }
      }
    }

    switch (action.kind) {
      case 'single-delete':
        return {
          title: `Delete ${action.agent.name}?`,
          description:
            'This removes the local demonstration record from your My Agents list. No live marketplace deployment is affected.',
          confirmLabel: 'Delete Demo Record',
          destructive: true,
        }
      case 'single-status':
        return {
          title: `${action.nextStatus === 'Published' ? 'Publish' : action.nextStatus === 'Unpublished' ? 'Unpublish' : 'Archive'} ${action.agent.name}?`,
          description: `Update the local demonstration status of "${action.agent.name}" to ${action.nextStatus}.`,
          confirmLabel: `Set ${action.nextStatus}`,
          destructive: action.nextStatus === 'Archived',
        }
      case 'bulk-delete':
        return {
          title: `Delete ${action.ids.length} selected agents?`,
          description:
            'This removes the selected local demonstration records. No live marketplace agents are affected.',
          confirmLabel: `Delete (${action.ids.length})`,
          destructive: true,
        }
      case 'bulk-status':
        return {
          title: `Update ${action.ids.length} selected agents?`,
          description: `Set the local demonstration status of ${action.ids.length} selected agent(s) to ${action.nextStatus}.`,
          confirmLabel: `Set ${action.nextStatus}`,
          destructive: action.nextStatus === 'Archived',
        }
    }
  }

  const STATUS_ACTION: Record<'Published' | 'Unpublished' | 'Archived', LiveAgentAction> = {
    Published: 'publish',
    Unpublished: 'unpublish',
    Archived: 'archive',
  }

  const handleConfirmLive = async (action: PendingConfirmAction) => {
    setActionBusy(true)
    setErrorMessage(null)
    try {
      if (action.kind === 'single-delete' || action.kind === 'single-status') {
        const kind = action.kind === 'single-delete' ? 'delete' : STATUS_ACTION[action.nextStatus]
        const res = await runLiveAction(action.agent.id, kind)
        if (res.ok) {
          setFeedbackMessage(res.message)
          if (kind === 'delete') {
            setSelectedIds((prev) => prev.filter((id) => id !== action.agent.id))
            if (drawerAgent?.id === action.agent.id) setDrawerAgent(null)
          }
        } else {
          setErrorMessage(res.message)
        }
      } else {
        const kind = action.kind === 'bulk-delete' ? 'delete' : STATUS_ACTION[action.nextStatus]
        const res = await runLiveBulk(action.ids, kind)
        setSelectedIds([])
        if (res.succeeded > 0) setFeedbackMessage(`${res.succeeded} agent(s) updated on the server.`)
        if (res.failed.length > 0) {
          setErrorMessage(
            `${res.failed.length} could not be changed: ${res.failed.map((f) => f.message).join(' · ')}`
          )
        }
      }
    } finally {
      setActionBusy(false)
      setPendingConfirm(null)
    }
  }

  const handleConfirmAction = () => {
    if (!pendingConfirm) return
    if (isLive) {
      void handleConfirmLive(pendingConfirm)
      return
    }

    switch (pendingConfirm.kind) {
      case 'single-delete':
        deleteAgent(pendingConfirm.agent.id)
        setSelectedIds((prev) =>
          prev.filter((id) => id !== pendingConfirm.agent.id)
        )
        if (drawerAgent?.id === pendingConfirm.agent.id) {
          setDrawerAgent(null)
        }
        setFeedbackMessage(
          `Removed local demo record "${pendingConfirm.agent.name}".`
        )
        break
      case 'single-status':
        updateAgentStatus(pendingConfirm.agent.id, pendingConfirm.nextStatus)
        setFeedbackMessage(
          `Updated "${pendingConfirm.agent.name}" status to ${pendingConfirm.nextStatus} (Demo).`
        )
        break
      case 'bulk-delete':
        bulkDeleteAgents(pendingConfirm.ids)
        setSelectedIds([])
        setFeedbackMessage(
          `Deleted ${pendingConfirm.ids.length} local demo agent(s).`
        )
        break
      case 'bulk-status':
        bulkUpdateStatus(pendingConfirm.ids, pendingConfirm.nextStatus)
        setSelectedIds([])
        setFeedbackMessage(
          `Updated ${pendingConfirm.ids.length} agent(s) to ${pendingConfirm.nextStatus} (Demo).`
        )
        break
    }

    setPendingConfirm(null)
  }

  const confirmCopy = getConfirmCopy(pendingConfirm)

  return (
    <DeveloperLayout>
      <div className="space-y-6">
        <MyAgentsHeader />

        <div
          className={
            'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ' +
            (isLive
              ? 'border-emerald-200/80 bg-emerald-50/60 text-emerald-800'
              : 'border-amber-200/80 bg-amber-50/70 text-amber-800')
          }
        >
          <span>
            {isLive
              ? `Live data: agents you own and team agents you can access, loaded from the ${brand.name} API. Users, earnings and success rate are not tracked yet.`
              : 'Demo catalogue: illustrative agents and metrics stored only in this browser. Changes here do not touch the server.'}
          </span>
          {!isLive && (
            <button
              type="button"
              onClick={() => switchMode('live')}
              className="font-semibold underline underline-offset-2 cursor-pointer"
            >
              Back to my live agents
            </button>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
          >
            <span className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {errorMessage}
            </span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {feedbackMessage && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-2.5 text-xs font-medium text-forge"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {feedbackMessage}
            </span>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              className="text-xs font-semibold underline hover:text-ink cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <AgentStats />

        <AgentStatusTabs
          activeTab={activeTab}
          onTabChange={handleTabChange}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q)
            setCurrentPage(1)
          }}
          filtersOpen={filtersOpen}
          onToggleFilters={() => setFiltersOpen((prev) => !prev)}
        />

        <AgentSearchFilters
          open={filtersOpen}
          category={categoryFilter}
          onCategoryChange={(cat) => {
            setCategoryFilter(cat)
            setCurrentPage(1)
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(st) => {
            setStatusFilter(st)
            setCurrentPage(1)
          }}
          sortBy={sortBy}
          onSortByChange={(sort) => setSortBy(sort)}
          onReset={handleResetFilters}
        />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left / Center Management Area */}
          <div className="space-y-6 xl:col-span-8">
            <AgentQuickCards onOpenDrawer={(agent) => setDrawerAgent(agent)} />

            <section
              aria-label="All Agents Table"
              className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">
                    All Agents
                  </h2>
                  <p className="text-xs text-slate-500">
                    Manage versions, lifecycle status, and demo performance
                    metrics.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <BulkActions
                    selectedCount={selectedIds.length}
                    onBulkPublish={() =>
                      setPendingConfirm({
                        kind: 'bulk-status',
                        ids: selectedIds,
                        nextStatus: 'Published',
                      })
                    }
                    onBulkUnpublish={() =>
                      setPendingConfirm({
                        kind: 'bulk-status',
                        ids: selectedIds,
                        nextStatus: 'Unpublished',
                      })
                    }
                    onBulkArchive={() =>
                      setPendingConfirm({
                        kind: 'bulk-status',
                        ids: selectedIds,
                        nextStatus: 'Archived',
                      })
                    }
                    onBulkDelete={() =>
                      setPendingConfirm({
                        kind: 'bulk-delete',
                        ids: selectedIds,
                      })
                    }
                  />

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as AgentSortOption)}
                    aria-label="Sort agents"
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
                  >
                    <option value="earnings">Sort by: Earnings</option>
                    <option value="executions">Sort by: Executions</option>
                    <option value="name">Sort by: Name</option>
                    <option value="updated">Sort by: Last Updated</option>
                    <option value="created">Sort by: Creation Date</option>
                  </select>
                </div>
              </div>

              {isLive && (liveStatus === 'loading' || liveStatus === 'idle') ? (
                <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-forge" /> Loading your agents…
                </div>
              ) : isLive && liveStatus === 'error' ? (
                <div role="alert" className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/40 py-10 text-center">
                  <AlertTriangle className="h-7 w-7 text-rose-500" />
                  <p className="mt-2 font-display text-sm font-bold text-ink">Could not load your agents</p>
                  <p className="mt-1 text-xs text-slate-500">{liveError}</p>
                  <button
                    type="button"
                    onClick={() => void loadLive()}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-forge px-3 py-1.5 text-xs font-semibold text-on-primary cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </button>
                </div>
              ) : isLive && agents.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-12 text-center">
                  <p className="font-display text-sm font-bold text-ink">You have no agents yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Agents you create, and team agents you can access, appear here.
                  </p>
                  <Link
                    to="/dev/agents/new"
                    className="mt-3 rounded-lg bg-forge px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-forge-deep"
                  >
                    Create an agent
                  </Link>
                </div>
              ) : paginatedAgents.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-12 text-center">
                  <SearchX className="h-8 w-8 text-slate-400" />
                  <p className="mt-2 font-display text-sm font-bold text-ink">
                    No agents match your filters
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try adjusting your search query, status tab, or category
                    filter.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-3 rounded-lg bg-forge px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-forge-deep cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : viewMode === 'table' ? (
                <AgentTable
                  agents={paginatedAgents}
                  selectedIds={selectedIds}
                  onToggleSelect={handleToggleSelect}
                  onToggleSelectAll={handleToggleSelectAll}
                  onSelectRow={handleSelectRow}
                  onDuplicate={handleDuplicate}
                  onRequestPublishToggle={(agent) =>
                    setPendingConfirm({
                      kind: 'single-status',
                      agent,
                      nextStatus:
                        agent.status === 'Published'
                          ? 'Unpublished'
                          : 'Published',
                    })
                  }
                  onRequestArchive={(agent) =>
                    setPendingConfirm({
                      kind: 'single-status',
                      agent,
                      nextStatus: 'Archived',
                    })
                  }
                  onRequestDelete={(agent) =>
                    setPendingConfirm({
                      kind: 'single-delete',
                      agent,
                    })
                  }
                />
              ) : (
                <AgentGrid
                  agents={paginatedAgents}
                  selectedIds={selectedIds}
                  onToggleSelect={handleToggleSelect}
                  onSelectRow={handleSelectRow}
                  onDuplicate={handleDuplicate}
                  onRequestPublishToggle={(agent) =>
                    setPendingConfirm({
                      kind: 'single-status',
                      agent,
                      nextStatus:
                        agent.status === 'Published'
                          ? 'Unpublished'
                          : 'Published',
                    })
                  }
                  onRequestArchive={(agent) =>
                    setPendingConfirm({
                      kind: 'single-status',
                      agent,
                      nextStatus: 'Archived',
                    })
                  }
                  onRequestDelete={(agent) =>
                    setPendingConfirm({
                      kind: 'single-delete',
                      agent,
                    })
                  }
                />
              )}

              <AgentPagination
                currentPage={safePage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={filteredAgents.length}
                onPageChange={setCurrentPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setCurrentPage(1)
                }}
              />
            </section>
          </div>

          {/* Right Agent Insights Panel */}
          <div className="xl:col-span-4">
            <AgentInsights />
          </div>
        </div>
      </div>

      <AgentDetailsDrawer
        agent={drawerAgent}
        onClose={() => setDrawerAgent(null)}
      />

      <AgentConfirmationModal
        open={Boolean(pendingConfirm)}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.confirmLabel}
        destructive={confirmCopy.destructive}
        busy={actionBusy}
        onCancel={() => {
          if (!actionBusy) setPendingConfirm(null)
        }}
        onConfirm={handleConfirmAction}
      />
    </DeveloperLayout>
  )
}
