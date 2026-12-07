import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterPool, poolCsv, poolStatuses } from '../../resources/js/pages/employer/candidate-pool-utils.mjs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const bundled = await build({ entryPoints: ['resources/js/pages/employer/CandidatePool.jsx'], bundle: true, write: false, platform: 'node', format: 'cjs', loader: { '.css': 'empty' }, external: ['react', 'react-dom', 'react-router-dom', 'lucide-react', 'axios'] });
const componentModule = { exports: {} };
new Function('require', 'module', 'exports', bundled.outputFiles[0].text)(createRequire(import.meta.url), componentModule, componentModule.exports);
const CandidatePool = componentModule.exports.default;
const data = { jobs: [{ id: 1, title: 'Operator' }, { id: 2, title: 'Technician' }], candidate_pool: [{ ...recordsFixture(), job_post_id: 1 }, { ...recordsFixture(), first_name: 'Other candidate', job_post_id: 2 }] };
function recordsFixture() { return { first_name: 'Asha', last_name: 'Rao', candidate_id: 1, title: 'Operator', status: 'shortlisted' }; }
function renderPool(path) {
    return renderToStaticMarkup(React.createElement(MemoryRouter, { initialEntries: [path] }, React.createElement(Routes, null,
        React.createElement(Route, { path: '/employer/talent', element: React.createElement(CandidatePool, { data }) }),
        React.createElement(Route, { path: '/employer/talent/:jobId', element: React.createElement(CandidatePool, { data }) }))));
}
test('pool starts with jobs and opens a job-scoped candidate page', () => {
    const selection = renderPool('/employer/talent');
    assert.ok(selection.includes('/employer/talent/1'));
    assert.ok(selection.includes('/employer/talent/2'));
    assert.ok(!selection.includes('Asha Rao'));
    assert.ok(!selection.includes('Export CSV'));
    const candidates = renderPool('/employer/talent/1');
    assert.ok(candidates.includes('Asha Rao'));
    assert.ok(!candidates.includes('Other candidate'));
    assert.ok(candidates.includes('Export CSV (1)'));
    assert.ok(candidates.includes('Select another job'));
    assert.ok(candidates.includes('All statuses'));
    assert.ok(candidates.includes('type="month"'));
    assert.ok(renderPool('/employer/talent/999').includes('Job not found'));
});

const records = Array.from({ length: 25 }, (_, i) => ({ candidate_code: `C${i}`, first_name: 'Asha', last_name: 'Rao', job_post_id: 1, title: 'Operator', status: 'joined', status_month: '2026-11', status_date: '2026-11-05', skills: 'Machine, operation' }));
test('employer-rejected cards offer review again', () => {
    const original = data.candidate_pool;
    try {
        data.candidate_pool = [{ ...recordsFixture(), job_post_id: 1, status: 'rejected', can_review_again: true }];
        assert.ok(renderPool('/employer/talent/1?status=rejected').includes('Review again'));
        data.candidate_pool[0].can_review_again = false;
        assert.ok(!renderPool('/employer/talent/1?status=rejected').includes('Review again'));
    } finally { data.candidate_pool = original; }
});
test('job, status, month and search filters combine', () => {
    const input = [...records, { ...records[0], job_post_id: 2 }, { ...records[0], status: 'rejected' }, { ...records[0], status_month: '2026-10' }];
    assert.equal(filterPool(input, { job: '1', status: 'joined', month: '2026-11', query: 'machine' }).length, 25);
    assert.equal(filterPool(input, { query: 'unmatched' }).length, 0);
    assert.equal(filterPool(input, {}).length, 28);
    assert.deepEqual(Object.values(poolStatuses), ['Shortlisted', 'Rejected', 'Interview scheduled', 'Interviewed', 'Joined']);
});
test('CSV exports all filtered rows beyond page size and escapes spreadsheet content', () => {
    const filtered = filterPool([...records, { ...records[0], job_post_id: 2 }], { job: '1' });
    const csv = poolCsv(filtered);
    assert.equal(csv.split('\r\n').length, 26);
    assert.ok(csv.includes('"C24"'));
    assert.ok(csv.includes('"Machine, operation"'));
    const escaped = poolCsv([{ ...records[0], first_name: '=1+1', title: 'A "quoted" job' }]);
    assert.ok(escaped.includes('"\'=1+1 Rao"'));
    assert.ok(escaped.includes('"A ""quoted"" job"'));
});
