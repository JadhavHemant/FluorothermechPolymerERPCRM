// Import global styles for the application
import './App.css'
import './styles/mobile-responsive.css'
import { useEffect, useState, useCallback } from 'react'
// Import the main routing component that handles all application routes
import  MainRouting  from './Components/MainRouting/MainRouting'
// Import Toaster component for displaying toast notifications
import { Toaster } from 'react-hot-toast'
// Import GlobalMessageListener for handling real-time chat messages
import GlobalMessageListener from './Components/chat/GlobalMessageListener'
import { MotionConfig } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'

/**
 * Read persisted theme preference with light mode default.
 */
const getInitialTheme = () => {
  const stored = localStorage.getItem('erp-theme')
  return stored === 'dark' ? 'dark' : 'light'
}

/**
 * Apply theme to document element using data-theme attribute,
 * legacy .dark class, color-scheme, and localStorage persistence.
 */
const applyTheme = (themeName) => {
  const normalized = themeName === 'dark' ? 'dark' : 'light'
  const root = document.documentElement
  root.setAttribute('data-theme', normalized)
  root.style.colorScheme = normalized
  root.classList.toggle('dark', normalized === 'dark')
  if (localStorage.getItem('erp-theme') !== normalized) {
    localStorage.setItem('erp-theme', normalized)
  }
  window.dispatchEvent(new CustomEvent('erp-theme-change', { detail: { theme: normalized } }))
}

/**
 * Main App component - Root component of the React application
 * Sets up centralized light/dark theme management, toasts, message listener, and routing.
 */
function App() {
  const [theme, setTheme] = useState(getInitialTheme)

  // Apply theme on mount and whenever theme changes
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Sync theme across tabs and same-tab theme triggers (e.g. LoginPage)
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'erp-theme') {
        const next = e.newValue === 'dark' ? 'dark' : 'light'
        setTheme((prev) => (prev === next ? prev : next))
      }
    }
    const handleCustomTheme = (e) => {
      const next = e.detail?.theme === 'dark' ? 'dark' : 'light'
      setTheme((prev) => (prev === next ? prev : next))
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('erp-theme-change', handleCustomTheme)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('erp-theme-change', handleCustomTheme)
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme((value) => (value === 'dark' ? 'light' : 'dark'))
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <button
        type="button"
        className="erp-theme-toggle"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      >
        <span className="erp-theme-toggle__track">
          <span className="erp-theme-toggle__thumb">
            {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
          </span>
        </span>
      </button>
      {/* Toast notification component positioned at top-right of the screen */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--card-background)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
          },
        }}
      />
      {/* Global listener for real-time chat messages across the application */}
      <GlobalMessageListener />
      {/* Main routing component that handles all application navigation */}
      <MainRouting/>
    </MotionConfig>
  )
}

export default App
