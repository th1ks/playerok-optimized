import { requireEditableListing } from '../../utils/editableListing'

export default defineEventHandler(event => requireEditableListing(event, getQuery(event).slug))
