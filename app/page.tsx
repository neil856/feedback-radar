import type { Metadata } from 'next'
import { ToolPage } from '@/components/data/tool-page'
import { FeedbackWorkspace } from '@/components/data/feedback-workspace'
export const metadata: Metadata = { title: 'Feedback Radar', description: 'Turn real reviews and support tickets into an inspectable theme map, a review queue and labelled data you can export.' }
export default function Page() { return <ToolPage number="02" title="Feedback" accent="Radar." description="Turn real reviews and support tickets into an inspectable theme map, a review queue and labelled data you can export."><FeedbackWorkspace /></ToolPage> }
