import { Suspense, type ReactElement } from 'react'
import CentreComparison from '~/components/centre-comparison.tsx'

const ComparePage = (): ReactElement => (
  <Suspense
    fallback={
      <main className='container state-panel' role='status'>
        Loading centre comparison…
      </main>
    }
  >
    <CentreComparison />
  </Suspense>
)

export default ComparePage
