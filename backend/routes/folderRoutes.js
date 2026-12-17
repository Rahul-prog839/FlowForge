const router = require('express').Router()
const protect = require('../middleware/auth')
const {
  listFolders,
  createFolder,
  updateFolder,
  deleteFolder
} = require('../controllers/folderController')

router.use(protect)
router.get('/', listFolders)
router.post('/', createFolder)
router.put('/:id', updateFolder)
router.delete('/:id', deleteFolder)

module.exports = router
