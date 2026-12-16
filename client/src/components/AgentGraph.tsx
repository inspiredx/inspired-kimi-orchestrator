import type { AgentId, AgentState, DashboardState, RunState } from '@agent-command-center/shared';
import { Background, BackgroundVariant, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react';
import { GitBranch, LoaderCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useMemo, type MouseEvent } from 'react';
import { AGENT_NAMES, AGENT_ORDER, AGENT_ROLES, AGENT_STATUS_LABELS } from '../utils/agents';
import { AgentIcon } from './AgentIcon';

import '@xyflow/react/dist/style.css';

type AgentNodeData = { agent: AgentState };
type AgentFlowNode = Node<AgentNodeData, 'agent'>;
type EdgeTone = 'pending' | 'active' | 'done' | 'error';

const NODE_POSITIONS: Record<AgentId, { x: number; y: number }> = {
  coordinator: { x: 20, y: 210 },
  pragmatic: { x: 340, y: 0 },
  researcher: { x: 340, y: 210 },
  skeptic: { x: 340, y: 420 },
  reviewer: { x: 670, y: 210 },
  integrator: { x: 970, y: 210 },
};

const EDGE_PAIRS: Array<[AgentId, AgentId]> = [
  ['coordinator', 'pragmatic'], ['coordinator', 'researcher'], ['coordinator', 'skeptic'],
  ['pragmatic', 'reviewer'], ['researcher', 'reviewer'], ['skeptic', 'reviewer'], ['reviewer', 'integrator'],
];

const EDGE_COLORS: Record<EdgeTone, string> = { pending: '#aaa496', active: '#ed5a35', done: '#2854c5', error: '#bd302b' };
const NODE_COLORS = { idle: '#969084', queued: '#d89b27', running: '#ed5a35', waiting: '#d89b27', done: '#2854c5', error: '#bd302b', stopped: '#68675f' };

function AgentNodeView({ data, selected }: NodeProps<AgentFlowNode>) {
  const { agent } = data;
  const index = AGENT_ORDER.indexOf(agent.id) + 1;
  return (
    <div className={`flow-node flow-node--${agent.id} flow-node--${agent.status} ${selected ? 'flow-node--selected' : ''}`}>
      {agent.id !== 'coordinator' && <Handle type="target" position={Position.Left} isConnectable={false} />}
      <div className="flow-node-stripe" />
      <div className="flow-node-topline">
        <span className="flow-node-index">0{index}</span>
        <div className={`agent-avatar agent-avatar--${agent.id}`}><AgentIcon agentId={agent.id} size={18} /></div>
        <span className={`node-status node-status--${agent.status}`}>
          {agent.status === 'running' && <LoaderCircle className="spin" size={11} />}{AGENT_STATUS_LABELS[agent.status]}
        </span>
      </div>
      <h3>{AGENT_NAMES[agent.id]}</h3>
      <span className="flow-node-role">{AGENT_ROLES[agent.id]}</span>
      <p className={agent.error ? 'flow-node-error' : ''}>{agent.error || agent.preview || 'Ожидает постановки задачи'}</p>
      <div className="flow-node-bottomline"><span>ОТДЕЛ / 0{index}</span><div className="node-signal" aria-hidden="true"><i /><i /><i /><i /></div></div>
      {agent.id !== 'integrator' && <Handle type="source" position={Position.Right} isConnectable={false} />}
    </div>
  );
}

const nodeTypes = { agent: AgentNodeView };

function getEdgeTone(source: AgentState, target: AgentState, run: RunState | null): EdgeTone {
  if (!run || run.stage === 'idle') return 'pending';
  if ((source.status === 'error' || target.status === 'error') && run.status !== 'completed') return 'error';
  if (target.status === 'running') return 'active';
  if (['done', 'waiting', 'stopped'].includes(target.status) || run.stage === 'completed') return 'done';
  const sourceStage = source.id === 'coordinator' ? ['planning', 'solutions'].includes(run.stage) : source.id === 'reviewer' ? run.stage === 'synthesis' : run.stage === 'review';
  return run.status === 'running' && sourceStage && ['done', 'running', 'waiting'].includes(source.status) ? 'active' : 'pending';
}

interface AgentGraphProps {
  agents: DashboardState['agents'];
  run: RunState | null;
  selectedId: AgentId;
  onSelect: (agentId: AgentId) => void;
}

export function AgentGraph({ agents, run, selectedId, onSelect }: AgentGraphProps) {
  const nodes = useMemo<AgentFlowNode[]>(() => AGENT_ORDER.map((id) => ({ id, type: 'agent', position: NODE_POSITIONS[id], data: { agent: agents[id] }, selected: selectedId === id, draggable: false, connectable: false })), [agents, selectedId]);
  const edges = useMemo<Edge[]>(() => EDGE_PAIRS.map(([sourceId, targetId]) => {
    const tone = getEdgeTone(agents[sourceId], agents[targetId], run);
    const color = EDGE_COLORS[tone];
    return {
      id: `${sourceId}-${targetId}`, source: sourceId, target: targetId, animated: tone === 'active',
      className: `flow-edge flow-edge--${tone}`,
      style: { stroke: color, strokeWidth: tone === 'active' ? 3 : 1.8, opacity: tone === 'pending' ? 0.55 : 1 },
      markerEnd: { type: MarkerType.ArrowClosed, width: 17, height: 17, color },
    };
  }), [agents, run]);
  const handleNodeClick = useCallback((_event: MouseEvent, node: AgentFlowNode) => onSelect(node.id as AgentId), [onSelect]);

  return (
    <motion.section className="panel graph-panel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, delay: 0.1 }}>
      <div className="panel-heading graph-heading">
        <div><div className="section-kicker"><GitBranch size={14} /> Полевая схема / live</div><h2>Передача решений</h2></div>
        <div className="graph-legend" aria-label="Обозначения связей"><span><i className="legend-line legend-line--active" />В работе</span><span><i className="legend-line legend-line--done" />Принято</span></div>
      </div>
      <div className="graph-folio" aria-hidden="true">СХЕМА 06-А</div>
      <div className="graph-canvas">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodeClick={handleNodeClick} fitView fitViewOptions={{ padding: 0.16, maxZoom: 1.05 }} minZoom={0.35} maxZoom={1.6} nodesDraggable={false} nodesConnectable={false} elementsSelectable panOnDrag zoomOnScroll preventScrolling={false} colorMode="light" proOptions={{ hideAttribution: true }}>
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="#b7b0a2" />
          <Controls position="bottom-left" showInteractive={false} />
          <MiniMap position="bottom-right" pannable zoomable nodeColor={(node) => NODE_COLORS[(node.data as AgentNodeData).agent.status]} maskColor="rgba(233, 228, 216, 0.74)" bgColor="#f4f0e7" />
        </ReactFlow>
      </div>
      <div className="graph-footer"><span>Узел открывает рабочую заметку специалиста</span><span>{run ? `Наряд ${run.id.slice(0, 8).toUpperCase()}` : 'Свободная схема'}</span></div>
    </motion.section>
  );
}
