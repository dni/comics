import { createRouter } from '@solidjs/router'
import { AuthProvider } from './auth/authContext'
import RequireAuth from './auth/RequireAuth'
import AppShell from './components/AppShell'
import UpdatePrompt from './components/UpdatePrompt'
import Footer from './components/Footer'
import Library from './routes/Library'
import ComicDetail from './routes/ComicDetail'
import Import from './routes/Import'
import ForSale from './routes/ForSale'
import FailedImports from './routes/FailedImports'

function ProtectedLibrary() {
  return (
    <RequireAuth>
      <AppShell>
        <Library />
      </AppShell>
    </RequireAuth>
  )
}

function ProtectedComicDetail() {
  return (
    <RequireAuth>
      <AppShell>
        <ComicDetail />
      </AppShell>
    </RequireAuth>
  )
}

function ProtectedImport() {
  return (
    <RequireAuth>
      <AppShell>
        <Import />
      </AppShell>
    </RequireAuth>
  )
}

function ProtectedFailedImports() {
  return (
    <RequireAuth>
      <AppShell>
        <FailedImports />
      </AppShell>
    </RequireAuth>
  )
}

const Router = createRouter({
  routes: [
    { path: '/for-sale', component: ForSale },
    { path: '/', component: ProtectedLibrary },
    { path: '/comic/:id', component: ProtectedComicDetail },
    { path: '/import', component: ProtectedImport },
    { path: '/failed', component: ProtectedFailedImports },
  ],
})

function App() {
  return (
    <AuthProvider>
      <UpdatePrompt />
      <Router>{(props) => <>{props.children}</>}</Router>
      <Footer />
    </AuthProvider>
  )
}

export default App
