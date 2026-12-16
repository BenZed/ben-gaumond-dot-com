import type { DevelopmentBookPageProps } from './pages/DevelopmentBookPage'
import type { ResumePageProps } from './pages/ResumePage'

export type Page =
  | { readonly kind: 'resume'; readonly data: ResumePageProps }
  | { readonly kind: 'book'; readonly data: DevelopmentBookPageProps }

export async function loadPage({ kind, data }: Page) {
  switch (kind) {
    case 'resume': {
      const { ResumePage } = await import('./pages/ResumePage')
      return <ResumePage {...data} />
    }
    case 'book': {
      const { DevelopmentBookPage } = await import('./pages/DevelopmentBookPage')
      return <DevelopmentBookPage {...data} />
    }
  }
}
