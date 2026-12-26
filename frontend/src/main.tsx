import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { IS_DESKTOP } from './config'
import './index.css'

if (IS_DESKTOP) void import('./desktopFonts')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>
)
