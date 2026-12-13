import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardDocumentIcon,
  KeyIcon,
  ShieldCheckIcon,
  TrashIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import {
  createScopedApiKey,
  getMcpAuditLogs,
  getMcpConnectors,
  revokeMcpToken,
} from '../../api/mcpConnectors';
import { showErrorToast } from '../../utils/toastUtils';

export default function AIConnectorsSettings() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState(['billing:read', 'crm:read', 'analytics:read']);
  const [expiresInDays, setExpiresInDays] = useState('90');
  const [revealedKey, setRevealedKey] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['mcp-connectors'],
    queryFn: getMcpConnectors,
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['mcp-audit-logs'],
    queryFn: () => getMcpAuditLogs(25),
  });

  const createMutation = useMutation({
    mutationFn: createScopedApiKey,
    onSuccess: (res) => {
      setRevealedKey(res.token || '');
      setName('');
      queryClient.invalidateQueries({ queryKey: ['mcp-connectors'] });
      toast.success('Scoped API key created. Copy it now—it will not be shown again.');
    },
    onError: (err) => showErrorToast(err, 'Failed to create API key'),
  });

  const revokeMutation = useMutation({
    mutationFn: revokeMcpToken,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mcp-connectors'] });
      toast.success('Connection revoked.');
    },
    onError: (err) => showErrorToast(err, 'Failed to revoke connection'),
  });

  const copyText = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedId(''), 2000);
  };

  const toggleScope = (scope) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreateKey = (e) => {
    e.preventDefault();
    if (!name.trim() || selectedScopes.length === 0) {
      toast.error('Enter a key name and select at least one scope.');
      return;
    }
    createMutation.mutate({
      name: name.trim(),
      scopes: selectedScopes,
      expires_in_days: expiresInDays ? Number(expiresInDays) : null,
    });
  };

  const mcpEndpoint = data?.mcp_endpoint || 'https://api.cenvora.co.in/mcp';
  const openapiUrl = data?.openapi_url || 'https://api.cenvora.co.in/api/integration/ai-openapi.json';
  const scopesCatalog = data?.available_scopes || [];
  const tokens = data?.tokens || [];

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <ShieldCheckIcon className="w-7 h-7 text-emerald-600" />
          AI Connectors (MCP)
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Connect ChatGPT, Claude, or Gemini directly to Cenvora via Remote MCP (Streamable HTTP + OAuth 2.1).
        </p>
      </div>

      {/* Plan banner */}
      {data && !data.plan_eligible && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          AI Connectors (MCP) are included in <strong>Pro</strong> and <strong>Business</strong> plans. Upgrade your subscription to authorize external AI clients.
        </div>
      )}

      {/* Connection Endpoints */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-4">
        <h2 className="text-base font-medium text-gray-900 dark:text-white">Remote Connection URLs</h2>
        {[
          { id: 'mcp', label: 'Remote MCP Endpoint (ChatGPT / Claude / Gemini)', value: mcpEndpoint },
          { id: 'openapi', label: 'OpenAPI 3.1 Actions URL (Custom GPT Actions)', value: openapiUrl },
        ].map((item) => (
          <div key={item.id} className="space-y-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{item.label}</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={item.value}
                className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-2 font-mono text-sm"
              />
              <button
                type="button"
                onClick={() => copyText(item.value, item.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                {copiedId === item.id ? (
                  <CheckIcon className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ClipboardDocumentIcon className="w-4 h-4" />
                )}
                Copy
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Scoped API Key */}
      <form
        onSubmit={handleCreateKey}
        className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyIcon className="w-5 h-5 text-gray-600" />
          <h2 className="text-base font-medium text-gray-900 dark:text-white">Generate Scoped API Key</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-500 mb-1">Key Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Claude Desktop or Custom Agent"
              className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Expiry (days, optional)</label>
            <input
              type="number"
              min="1"
              max="365"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-2">Scopes</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {scopesCatalog.map(({ scope, description }) => (
              <label
                key={scope}
                className="flex items-start gap-2 rounded-lg border border-gray-200 dark:border-gray-700 p-2.5 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <input
                  type="checkbox"
                  checked={selectedScopes.includes(scope)}
                  onChange={() => toggleScope(scope)}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-mono font-medium text-gray-900 dark:text-white">{scope}</span>
                  <span className="block text-gray-500 dark:text-gray-400">{description}</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {createMutation.isPending ? 'Generating…' : 'Create Scoped API Key'}
        </button>

        {revealedKey && (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 space-y-2">
            <p className="text-xs font-medium text-emerald-900">
              Save this key now — it is stored hashed and will never be displayed again:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded bg-white px-3 py-2 text-xs font-mono text-gray-900 border border-emerald-200">
                {revealedKey}
              </code>
              <button
                type="button"
                onClick={() => copyText(revealedKey, 'new-key')}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Copy Key
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Connected Apps & Keys Table */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-3">
        <h2 className="text-base font-medium text-gray-900 dark:text-white">Connected Apps & API Keys</h2>
        {isLoading ? (
          <p className="text-sm text-gray-500">Loading connections…</p>
        ) : tokens.length === 0 ? (
          <p className="text-sm text-gray-500">No AI clients connected yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 text-xs text-gray-500">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Prefix</th>
                  <th className="py-2 pr-3">Scopes</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {tokens.map((tok) => (
                  <tr key={tok.id}>
                    <td className="py-2.5 pr-3 font-medium text-gray-900 dark:text-white">{tok.name}</td>
                    <td className="py-2.5 pr-3 uppercase text-xs text-gray-500">{tok.token_type}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs">{tok.token_prefix}…</td>
                    <td className="py-2.5 pr-3 text-xs text-gray-600 dark:text-gray-400">
                      {(tok.scopes || []).join(', ')}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                          tok.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {tok.is_active ? 'Active' : 'Revoked/Expired'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {tok.is_active && (
                        <button
                          type="button"
                          onClick={() => revokeMutation.mutate(tok.id)}
                          className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"
                        >
                          <TrashIcon className="w-4 h-4" />
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent MCP Tool Call Audit Log */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-3">
        <h2 className="text-base font-medium text-gray-900 dark:text-white">Recent AI Tool Activity</h2>
        {auditLogs.length === 0 ? (
          <p className="text-sm text-gray-500">No MCP tool calls recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 text-gray-500">
                  <th className="py-2 pr-3">Tool</th>
                  <th className="py-2 pr-3">Client</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Duration</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono">{log.tool_name}</td>
                    <td className="py-2 pr-3">{log.client_name || '—'}</td>
                    <td className="py-2 pr-3 capitalize">{log.status}</td>
                    <td className="py-2 pr-3">{log.duration_ms} ms</td>
                    <td className="py-2 text-gray-500">{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
