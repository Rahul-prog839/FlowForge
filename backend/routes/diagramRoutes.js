const router = require('express').Router()
const protect = require('../middleware/auth')
const { suggest } = require('../controllers/diagramSuggestionController')
const { editDiagram } = require('../controllers/diagramEditorController')
const {
  createDiagram,
  listDiagrams,
  getSharedDiagram,
  getDiagram,
  getDiagramVersions,
  restoreDiagramVersion,
  updateDiagram,
  deleteDiagram,
  generate,
  share,
  unshare
} = require('../controllers/diagramController')

// Public read-only route. Keep this before authentication middleware.
router.get('/shared/:token', getSharedDiagram)

router.use(protect)

router.post('/generate', generate)
router.post('/suggestions', suggest)
router.post('/edit', editDiagram)
router.get('/', listDiagrams)
router.post('/', createDiagram)

// Specific version routes must be declared before the generic /:id route.
router.get('/:id/versions', getDiagramVersions)
router.post('/:id/versions/:versionId/restore', restoreDiagramVersion)

router.get('/:id', getDiagram)
router.put('/:id', updateDiagram)
router.delete('/:id', deleteDiagram)
router.post('/:id/share', share)
router.delete('/:id/share', unshare)

module.exports = router
