import { describe, expect, it } from 'vitest';

import { extractProblemDetails, getRequestId } from './problem';

describe('problem helpers', () => {
  it('reads x-request-id from a Response', () => {
    const response = new Response(null, { status: 500, headers: { 'x-request-id': ' req-1 ' } });
    expect(getRequestId(response)).toBe('req-1');
  });

  it('reads x-request-id from an RTK Query error meta response', () => {
    const response = new Response(null, { status: 400, headers: { 'x-request-id': 'req-2' } });
    expect(getRequestId({ status: 400, meta: { response } })).toBe('req-2');
  });

  it('returns undefined when the header is missing', () => {
    expect(getRequestId(new Response(null, { status: 500 }))).toBeUndefined();
    expect(getRequestId(null)).toBeUndefined();
  });

  it('extracts a structured ProblemDetails payload', () => {
    const problem = {
      type: 'https://example.test/problems/conflict',
      title: 'Conflict',
      status: 409,
      detail: 'Version mismatch',
      conflicts: [{ field: 'title' }],
    };
    expect(extractProblemDetails({ status: 409, data: problem })).toEqual(problem);
  });

  it('fills a missing body status from the outer error status', () => {
    expect(extractProblemDetails({ status: 409, data: { title: 'Conflict' } })).toEqual({
      title: 'Conflict',
      status: 409,
    });
  });

  it('falls back to status/message for non-RFC7807 payloads', () => {
    expect(extractProblemDetails({ status: 500, data: { message: 'nope' } })).toEqual({
      title: 'nope',
      detail: undefined,
      status: 500,
    });
    expect(extractProblemDetails({ status: 404, data: 'Not found' })).toEqual({
      title: 'Not found',
      status: 404,
    });
    expect(extractProblemDetails(new Error('network'))).toEqual({
      title: 'network',
      status: undefined,
    });
  });
});
