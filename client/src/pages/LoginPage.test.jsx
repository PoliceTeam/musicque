import React from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import LoginPage from './LoginPage'

const auth = vi.hoisted(() => ({ isAuthenticated: false, loading: false, login: vi.fn(), register: vi.fn() }))
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../components/Auth/useSso', () => ({ useSso: () => ({ enabled: false, loading: false }) }))

const LocationProbe = () => <output aria-label='Location'>{useLocation().pathname}</output>
const App = () => (
  <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/workspace' } }]}>
    <Routes>
      <Route path='/login' element={<LoginPage initialMode='login' />} />
      <Route path='/register' element={<LoginPage initialMode='register' />} />
      <Route path='*' element={null} />
    </Routes>
    <LocationProbe />
  </MemoryRouter>
)

it('chuyển sang đăng ký giữ tên đã gõ và vẫn nhớ trang định vào', async () => {
  const { rerender } = render(<App />)
  await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'lan')
  await userEvent.click(screen.getByRole('button', { name: 'Đăng ký ngay' }))
  expect(screen.getByRole('heading', { name: 'Tạo tài khoản' })).toBeInTheDocument()
  expect(screen.getByLabelText('Location')).toHaveTextContent(/^\/register$/)
  expect(screen.getByLabelText('Tên đăng nhập')).toHaveValue('lan')

  auth.isAuthenticated = true
  rerender(<App />)
  expect(await screen.findByText('/workspace')).toBeInTheDocument()
})
