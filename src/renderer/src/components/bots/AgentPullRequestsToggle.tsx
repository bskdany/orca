import React from 'react'
import { GitPullRequest } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { appStoreActions } from '@/store/actions'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { AGENT_PULL_REQUESTS_GROUP_KEY } from '../../../../shared/sidebar-list/sections/group-keys'

export function AgentPullRequestsToggle(): React.JSX.Element {
  const t = useTranslate()
  const collapsed = useAppStoreKey('collapsedGroups', (groups) =>
    groups.has(AGENT_PULL_REQUESTS_GROUP_KEY)
  )
  const title = t('auto.components.TaskPage.backToPullRequests', 'Pull requests')
  const label = collapsed
    ? t('sidebar.projectsSection.expand', 'Expand {{title}}', { title })
    : t('sidebar.projectsSection.collapse', 'Collapse {{title}}', { title })
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={collapsed ? 'ghost-muted' : 'muted-field-icon'}
          size="icon-xs"
          aria-label={label}
          aria-expanded={!collapsed}
          onClick={() => appStoreActions.toggleCollapsedGroup(AGENT_PULL_REQUESTS_GROUP_KEY)}
        >
          <GitPullRequest className="size-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
