import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// The page keeps the message in state. A refresh or Back should not show it again.
export default function useCreated() {
  const { pathname, search, hash, state } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (state?.created) navigate({ pathname, search, hash }, { replace: true, state: null })
  }, [state, pathname, search, hash, navigate])

  return state?.created
}
