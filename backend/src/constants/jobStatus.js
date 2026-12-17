export const JOB_STATUS = Object.freeze({
  DRAFT: 'draft',
  OPEN: 'open',
  CLOSED: 'closed',
  FILLED: 'filled',
  ARCHIVED: 'archived',
});

export const JOB_STATUS_VALUES = Object.freeze(Object.values(JOB_STATUS));

export default JOB_STATUS;