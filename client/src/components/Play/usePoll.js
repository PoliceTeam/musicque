import { useEffect, useState } from 'react'

/** Hỏi lại trạng thái định kỳ; lỗi mạng thì giữ số liệu cũ và chờ lượt sau. `request` phải là hàm cố định. */
const usePoll = (request, ms) => {
  const [data, setData] = useState(null)

  useEffect(() => {
    let alive = true
    const load = () => request().then((res) => alive && setData(res.data)).catch(() => {})
    load()
    const id = window.setInterval(load, ms)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [request, ms])

  return data
}

export default usePoll
