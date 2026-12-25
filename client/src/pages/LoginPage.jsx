import React, { useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import AuthForm from '../components/Auth/AuthForm'
import PoliteMark from '../components/Brand/PoliteMark'
import { useAuth } from '../contexts/AuthContext'

/** Dùng chung cho /login và /register — đổi qua lại bằng chính đường dẫn để nút Back và link chia sẻ đúng. */
const LoginPage = ({ initialMode = 'login' }) => {
  const { isAuthenticated, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const redirectTo = location.state?.from || '/'

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate(redirectTo, { replace: true })
    }
  }, [isAuthenticated, loading, navigate, redirectTo])

  return (
    <div className='mq-login'>
      <section className='mq-login__poster'>
        <div className='mq-login__blocks'>
          <i /><i /><i /><i />
          <PoliteMark />
        </div>
        <p className='mq-login__pitch'>Cả phòng góp nhạc,<br />bài nhiều vote phát trước.</p>
      </section>

      <main className='mq-login__side'>
        <header className='mq-login__top'>
          <span className='mq-login__brand'>
            <img src='/brand/favicon.svg' alt='' width='38' height='38' />
            <strong>Musicque</strong>
          </span>
          <Link to='/' className='mq-login__back'>Về trang chủ</Link>
        </header>
        <div className='mq-login__form'>
          <AuthForm
            mode={initialMode}
            heading='h1'
            onSwitchMode={(next) => navigate(`/${next}`, { replace: true, state: location.state })}
          />
        </div>
      </main>
    </div>
  )
}

export default LoginPage
