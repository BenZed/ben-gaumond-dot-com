import { IconBrandLinkedin, IconDownload } from '@tabler/icons-react'

import { CodeBackground } from '../components/CodeBackground'
import { ExternalLink } from '../components/ExternalLink'
import { IconLink } from '../components/IconLink'
import { PrintContact } from '../components/PrintContact'
import { SiteLayout } from '../components/SiteLayout'
import { Toolkit } from '../components/Toolkit'
import { AboutSection } from '../sections/AboutSection'
import { ExperienceSection } from '../sections/ExperienceSection'
import { HeroSection } from '../sections/HeroSection'
import { WorkSection } from '../sections/WorkSection'
import { resolveTools } from '../util/resolveTools'
import type { Resume } from '../util/Resume'

export type ResumePageProps = Resume

export function ResumePage({ basics, experience, work, about, tools, toolkit }: ResumePageProps) {
  const featuredTools = resolveTools(tools, toolkit.featuredToolIds)

  return (
    <SiteLayout
      name={basics.name}
      footerLabel={basics.role}
      background={<CodeBackground />}
      sections={[experience.section, work.section, about.section]}
      actions={
        <>
          <IconLink
            href={basics.linkedinUrl}
            icon={IconBrandLinkedin}
            label="See what programming taught me about B2B Sales"
          />
          <ExternalLink href={basics.siteRepositoryUrl} label="View on GitHub" iconOnly />
          <IconLink
            href="./resume.pdf"
            download="ben-gaumond-resume.pdf"
            icon={IconDownload}
            label="Download My Resume"
          />
        </>
      }
    >
      <HeroSection basics={basics} />

      <PrintContact websiteUrl={basics.websiteUrl} linkedinUrl={basics.linkedinUrl} />

      <Toolkit toolkit={toolkit} tools={tools} featuredTools={featuredTools} />

      <ExperienceSection experience={experience} />

      <WorkSection work={work} positions={experience.positions} />

      <AboutSection
        about={about}
        location={basics.location}
        technologyLabels={featuredTools.map(({ label }) => label)}
      />
    </SiteLayout>
  )
}
