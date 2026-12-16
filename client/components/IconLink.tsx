import { ActionIcon } from '@mantine/core'
import type { TablerIcon } from '@tabler/icons-react'

import { HEADER_ACTION_SIZE } from '../util/theme'
import { HeaderTooltip } from './HeaderTooltip'
import { SiteIcon } from './SiteIcon'

export type IconLinkProps = {
  readonly label: string
  readonly href: string
  readonly icon: TablerIcon
  readonly download?: string
}
export function IconLink({ label, href, icon, download }: IconLinkProps) {
  return (
    <HeaderTooltip label={label}>
      <ActionIcon
        component="a"
        href={href}
        download={download}
        aria-label={label}
        variant="subtle"
        size={HEADER_ACTION_SIZE}
      >
        <SiteIcon icon={icon} />
      </ActionIcon>
    </HeaderTooltip>
  )
}
