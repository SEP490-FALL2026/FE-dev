export const itEvidence = {
  title: 'Evidence files',
  hint: 'Attach 1–{{maxFiles}} PDF, PNG, JPEG or WebP files within the organization’s current file size limit. Notes are optional.',
  purchaseHint:
    'Attach PDF, PNG or JPEG documents within the organization’s current file size limit. You can add up to {{maxFiles}} files within this case’s 20-file limit.',
  invalid: 'Choose up to {{maxFiles}} valid, nonempty files of the allowed types.',
  tooLarge: 'The file exceeds the current upload limit of {{maxSizeMb}} MB. Choose a smaller file.',
  required: 'Attach at least one completed evidence file.',
  rejected: 'Check the evidence files before trying again.',
  clearSelection: 'Clear selection error',
  remove: 'Remove {{name}}',
  download: 'Open file',
  uploadFailed: 'Could not upload the file. Remove and select it again to retry.',
  problems: {
    TOO_MANY: 'Attach no more than {{maxFiles}} files.',
    DUPLICATE: 'The same file was selected twice.',
    NOT_FOUND: 'The file is missing or belongs to another uploader. Upload it again.',
    PURPOSE_MISMATCH: 'The file is not evidence for this step. Upload it again.',
    ALREADY_ATTACHED: 'The file has already been used as evidence. Upload a new file.',
    NOT_READY_TO_ATTACH: 'The file is not ready. Remove and upload it again.',
    NOT_APPLICABLE: 'This step does not need evidence files. Refresh the record.'
  },
  empty: 'No evidence files attached.',
  note: 'Notes (optional)',
  states: { uploading: 'Uploading', ready: 'Ready', error: 'Upload failed. Remove and select the file again.' }
}
