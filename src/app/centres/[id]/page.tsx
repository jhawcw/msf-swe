import { Suspense, type ReactElement } from 'react'
import CentreDetails from '~/components/centre-details.tsx'

const CentrePage = (): ReactElement => (
  <Suspense
    fallback={
      <main className='container state-panel' role='status'>
        Loading centre details…
      </main>
    }
  >
    <CentreDetails />
  </Suspense>
)

export default CentrePage
