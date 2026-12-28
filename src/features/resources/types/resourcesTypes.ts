export interface DocArticleSection {
  id: string
  heading: string
  body: string
  codeSnippet?: string
  callout?: string
}

export interface DocumentationArticleItem {
  slug: string
  title: string
  description: string
  category: string
  readingTime: string
  sections: DocArticleSection[]
  relatedSlugs: string[]
}

export interface LearningModule {
  id: string
  title: string
  description: string
  duration: string
}

export interface LearningPathItem {
  slug: string
  title: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  modulesCount: number
  estimatedTime: string
  initialProgressPct: number
  objectives: string[]
  modules: LearningModule[]
}

export interface TutorialItem {
  slug: string
  title: string
  description: string
  duration: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  steps: string[]
  relatedSlugs: string[]
}

export interface FAQItem {
  id: string
  question: string
  answer: string
  category: string
}
