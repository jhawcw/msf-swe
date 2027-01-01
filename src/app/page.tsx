import { Suspense, type ReactElement } from 'react'
import CentreSearch from '~/components/centre-search.tsx'

const Home = (): ReactElement => {
  return (
    <Suspense
      fallback={
        <main className='container state-panel' role='status'>
          Loading Preschool Finder…
        </main>
      }
    >
      <CentreSearch />
    </Suspense>
  )
}

export default Home
