// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import OrderTracking from './pages/OrderTracking'
import { BrowserRouter, Route, Routes } from 'react-router-dom'

createRoot(document.getElementById('root')!).render(
<BrowserRouter>
  <Routes>
    <Route path="/" element={<App />} />
    <Route path="/mesa/:tableId" element={<App />} />
    <Route path="/pedido/:orderId" element={<OrderTracking />} />
  </Routes>
</BrowserRouter>
)
