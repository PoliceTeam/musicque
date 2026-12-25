import React from 'react'

/**
 * Chặn lỗi không cho lan ra toàn bộ cây React.
 *
 * Cần thiết cho các phần render bằng WebGL: <Canvas> của react-three-fiber
 * cố tình ném lỗi ra ngoài ("Throw exception outwards if anything within
 * canvas throws"), nên nếu không chặn thì một lần tải model/HDR thất bại
 * sẽ làm trắng cả trang chứ không chỉ hỏng phần 3D.
 *
 * fallback: node, hoặc hàm ({ error, retry }) => node để người dùng thử lại tại chỗ.
 * resetKey: đổi giá trị thì tự thử dựng lại (vd. chuyển trang).
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
    this.retry = () => this.setState({ hasError: false, error: null })
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error(`[ErrorBoundary${this.props.label ? ` ${this.props.label}` : ''}]`, error, info)
  }

  componentDidUpdate(previous) {
    if (this.state.hasError && previous.resetKey !== this.props.resetKey) this.retry()
  }

  render() {
    if (!this.state.hasError) return this.props.children
    const { fallback } = this.props
    if (typeof fallback === 'function') return fallback({ error: this.state.error, retry: this.retry })
    return fallback ?? null
  }
}

export default ErrorBoundary
