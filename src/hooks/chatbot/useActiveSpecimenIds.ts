import { PATHS } from '@/lib/constants'
import { matchPath, useLocation, useSearchParams } from 'react-router-dom'

// Process ID(s) of the specimen the user is looking at: the /record/:id page
// and/or the record open in the `?active=` detail dialog. Sent with every chat
// message as `context.active_process_ids` so BioChat can answer "Show the
// cropped image of this specimen" without a process ID in the text.
export const useActiveSpecimenIds = () => {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()

  const recordId = matchPath(PATHS.RECORD, pathname)?.params.id
  const activeId = searchParams.get('active')

  return [recordId, activeId].filter((id): id is string => !!id)
}
