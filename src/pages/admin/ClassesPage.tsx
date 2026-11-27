import { useEffect, useSyncExternalStore, useState } from 'react';
import { Plus, Edit, Trash2, AlertCircle } from 'lucide-react';
import {
  listWorkshops,
  createWorkshop,
  updateWorkshopDetails,
  deleteWorkshop,
  refreshAdminWorkshops,
  refreshAdminActivities,
  createActivity,
  updateActivity,
  deleteActivity,
} from '../../services/classService';
import { subscribe, getState } from '../../store';
import { ApiError } from '../../services/api';
import { Table } from '../../components/ui/Table';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import type { Workshop, Activity } from '../../types';

interface WorkshopFormData {
  activityId: string;
  activityName: string;
  groupId: 1 | 2;
  days: string;
  startTime: string;
  vacancies: number;
  professor: string;
}

interface ActivityFormData {
  name: string;
  groupId: 1 | 2;
}

export function ClassesPage() {
  useSyncExternalStore(subscribe, getState);

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 1 | 2>('all');
  const [activityFilter, setActivityFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ativa' | 'inativa'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWorkshop, setEditingWorkshop] = useState<Workshop | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Workshop | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [confirmDeleteActivity, setConfirmDeleteActivity] = useState<Activity | null>(null);
  const [activityFormData, setActivityFormData] = useState<ActivityFormData>({
    name: '',
    groupId: 1,
  });

  useEffect(() => {
    Promise.all([
      refreshAdminWorkshops().catch(() => undefined),
      refreshAdminActivities().catch(() => undefined),
    ]).finally(() => {
      setLoading(false);
      setActivitiesLoading(false);
    });
  }, []);

  // Recarregar atividades quando a lista de workshops mudar (para manter sincronizado)
  useEffect(() => {
    refreshAdminActivities().then(setActivities).catch(() => undefined);
  }, []);

  const workshops = listWorkshops();

  function mutationErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
      if (error.fields && Object.keys(error.fields).length > 0) {
        return Object.values(error.fields).join(' ');
      }
      return error.message;
    }
    return 'Não foi possível concluir a operação. Tente novamente.';
  }

  const filtered = workshops.filter((w) => {
    const matchesSearch = w.activityName.toLowerCase().includes(search.toLowerCase()) || w.professor.toLowerCase().includes(search.toLowerCase());
    const matchesGroup = groupFilter === 'all' || w.groupId === Number(groupFilter);
    const matchesActivity = !activityFilter || w.activityId === activityFilter;
    const matchesStatus = statusFilter === 'all' || w.status === statusFilter;
    return matchesSearch && matchesGroup && matchesActivity && matchesStatus;
  });

  const activitiesForGroup = groupFilter === 'all'
    ? activities
    : activities.filter((a) => a.groupId === groupFilter);

  // --- Workshop handlers ---
  const handleOpenCreateWorkshop = () => {
    setEditingWorkshop(null);
    setFormData({
      activityId: '',
      activityName: '',
      groupId: 1,
      days: 'Segundas e Quartas',
      startTime: '08:00',
      vacancies: 25,
      professor: '',
    });
    setModalOpen(true);
  };

  const handleEditWorkshop = (workshop: Workshop) => {
    setEditingWorkshop(workshop);
    setFormData({
      activityId: workshop.activityId,
      activityName: workshop.activityName,
      groupId: workshop.groupId,
      days: workshop.days,
      startTime: workshop.startTime,
      vacancies: workshop.vacancies,
      professor: workshop.professor,
    });
    setModalOpen(true);
  };

  const [formData, setFormData] = useState<WorkshopFormData>({
    activityId: '',
    activityName: '',
    groupId: 1,
    days: 'Segundas e Quartas',
    startTime: '08:00',
    vacancies: 25,
    professor: '',
  });

  const handleSubmitWorkshop = async (e: React.FormEvent) => {
    e.preventDefault();
    setMutationError(null);
    try {
      if (editingWorkshop) {
        await updateWorkshopDetails(editingWorkshop.id, {
          activityId: formData.activityId,
          groupId: formData.groupId,
          days: formData.days,
          startTime: formData.startTime,
          vacancies: formData.vacancies,
          professor: formData.professor,
        });
      } else {
        await createWorkshop(formData);
      }
      setModalOpen(false);
      setEditingWorkshop(null);
    } catch (error) {
      setMutationError(mutationErrorMessage(error));
    }
  };

  const handleDeleteWorkshop = (workshop: Workshop) => setConfirmDelete(workshop);
  const executeDeleteWorkshop = async () => {
    if (!confirmDelete) return;
    setMutationError(null);
    try {
      await deleteWorkshop(confirmDelete.id);
      setConfirmDelete(null);
    } catch (error) {
      setMutationError(mutationErrorMessage(error));
      setConfirmDelete(null);
    }
  };

  // --- Activity handlers ---
  const handleOpenCreateActivity = () => {
    setEditingActivity(null);
    setActivityFormData({ name: '', groupId: 1 });
    setActivityModalOpen(true);
  };

  const handleEditActivity = (activity: Activity) => {
    setEditingActivity(activity);
    setActivityFormData({ name: activity.name, groupId: activity.groupId as 1 | 2 });
    setActivityModalOpen(true);
  };

  const handleSubmitActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setMutationError(null);
    try {
      if (editingActivity) {
        await updateActivity(editingActivity.id, { name: activityFormData.name });
      } else {
        await createActivity(activityFormData);
      }
      setActivityModalOpen(false);
      setEditingActivity(null);
      // Recarregar atividades
      const fresh = await refreshAdminActivities();
      setActivities(fresh);
    } catch (error) {
      setMutationError(mutationErrorMessage(error));
    }
  };

  const handleDeleteActivity = (activity: Activity) => setConfirmDeleteActivity(activity);
  const executeDeleteActivity = async () => {
    if (!confirmDeleteActivity) return;
    setMutationError(null);
    try {
      await deleteActivity(confirmDeleteActivity.id);
      setConfirmDeleteActivity(null);
      const fresh = await refreshAdminActivities();
      setActivities(fresh);
    } catch (error) {
      setMutationError(mutationErrorMessage(error));
      setConfirmDeleteActivity(null);
    }
  };

  const columns = [
    { key: 'activityName', header: 'Atividade', render: (w: Workshop) => <p className="font-semibold text-[#1a1a1a]">{w.activityName}</p> },
    { key: 'groupId', header: 'Grupo', render: (w: Workshop) => <span className="text-xs font-semibold text-[#006F44]">{w.groupId === 1 ? 'G1' : 'G2'}</span> },
    { key: 'days', header: 'Dias', render: (w: Workshop) => w.days },
    { key: 'startTime', header: 'Horário', render: (w: Workshop) => w.startTime },
    { key: 'vacancies', header: 'Vagas', render: (w: Workshop) => <span className="font-mono text-[#1a1a1a]">{w.vacancies}</span> },
    { key: 'professor', header: 'Professor(a)', render: (w: Workshop) => w.professor },
    { key: 'status', header: 'Status', render: (w: Workshop) => <StatusBadge status={w.status} /> },
    {
      key: 'actions',
      header: 'Ações',
      render: (w: Workshop) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="w-10 h-10 flex items-center justify-center rounded-md text-[#1f4d6b] hover:bg-[#eaf2f7] transition-colors"
            onClick={() => handleEditWorkshop(w)}
            aria-label={`Editar ${w.activityName}`}
          >
            <Edit className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="w-10 h-10 flex items-center justify-center rounded-md text-[#a61b1b] hover:bg-[#fbeaea] transition-colors"
            onClick={() => handleDeleteWorkshop(w)}
            aria-label={`Excluir ${w.activityName}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1a1a1a] tracking-tight">Gerenciar Turmas e Atividades</h1>
          <p className="mt-1 text-sm text-[#595959]">Cadastre turmas, horários, vagas, professores e gerencie as atividades</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleOpenCreateWorkshop} leftIcon={<Plus className="h-4 w-4" />}>Nova Turma</Button>
          <Button onClick={handleOpenCreateActivity} leftIcon={<Plus className="h-4 w-4" />} variant="secondary">Nova Atividade</Button>
        </div>
      </div>

      {/* Seção de Atividades */}
      <section className="bg-white border border-[#d8d8d8] rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <h2 className="text-lg font-semibold text-[#1a1a1a]">Atividades Cadastradas</h2>
          <div className="flex flex-wrap gap-2">
            <Select
              label="Filtrar por grupo"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as any)}
              options={[{ value: 'all', label: 'Todos' }, { value: '1', label: 'Grupo 1 — Físicas' }, { value: '2', label: 'Grupo 2 — Socioeducativas' }]}
              className="w-auto"
            />
          </div>
        </div>

        {activitiesLoading ? (
          <div className="flex items-center justify-center gap-3 py-8" role="status">
            <LoadingSpinner />
            <p className="text-sm text-[#595959]">Carregando atividades…</p>
          </div>
        ) : activitiesForGroup.length === 0 ? (
          <p className="text-center text-[#595959] py-8">Nenhuma atividade cadastrada para este grupo.</p>
        ) : (
          <div className="space-y-2">
            {activitiesForGroup.map((activity) => (
              <div key={activity.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-[#fafafa] border border-[#d8d8d8] rounded-lg">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <span className="text-sm font-semibold uppercase tracking-widest text-[#006F44]">
                    {activity.groupId === 1 ? 'G1' : 'G2'}
                  </span>
                  <div>
                    <p className="font-semibold text-[#1a1a1a] truncate max-w-xs sm:max-w-md">{activity.name}</p>
                    <p className="text-xs text-[#595959] font-mono">{activity.id}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="w-10 h-10 flex items-center justify-center rounded-md text-[#1f4d6b] hover:bg-[#eaf2f7] transition-colors"
                    onClick={() => handleEditActivity(activity)}
                    aria-label={`Editar ${activity.name}`}
                  >
                    <Edit className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="w-10 h-10 flex items-center justify-center rounded-md text-[#a61b1b] hover:bg-[#fbeaea] transition-colors"
                    onClick={() => handleDeleteActivity(activity)}
                    aria-label={`Excluir ${activity.name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Seção de Turmas */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-4 bg-[#fafafa] border border-[#d8d8d8] rounded-lg p-4">
        <Input
          label="Buscar"
          placeholder="Atividade ou professor"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-xs"
        />
        <Select
          label="Grupo"
          value={groupFilter}
          onChange={(e) => { setGroupFilter(e.target.value as any); setActivityFilter(''); }}
          options={[{ value: 'all', label: 'Todos' }, { value: '1', label: 'Grupo 1' }, { value: '2', label: 'Grupo 2' }]}
          className="sm:max-w-xs"
        />
        <Select
          label="Atividade"
          value={activityFilter}
          onChange={(e) => setActivityFilter(e.target.value)}
          options={[{ value: '', label: 'Todas' }, ...activitiesForGroup.map((a) => ({ value: a.id, label: a.name }))]}
          disabled={groupFilter === 'all' || activitiesLoading}
          className="sm:max-w-xs"
        />
        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          options={[{ value: 'all', label: 'Todos' }, { value: 'ativa', label: 'Ativa' }, { value: 'inativa', label: 'Inativa' }]}
          className="sm:max-w-xs"
        />
        <p className="text-sm text-[#595959] self-end">
          Mostrando <strong>{filtered.length}</strong> de <strong>{workshops.length}</strong> turmas
        </p>
      </div>

      {mutationError && (
        <div className="flex items-start gap-3 p-4 bg-[#fbeaea] border border-[#a61b1b] rounded-lg" role="alert">
          <AlertCircle className="h-5 w-5 text-[#a61b1b] flex-shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm text-[#a61b1b]">{mutationError}</p>
        </div>
      )}

      <div className="border border-[#d8d8d8] rounded-lg overflow-hidden bg-white">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-12" role="status">
            <LoadingSpinner />
            <p className="text-sm text-[#595959]">Carregando turmas…</p>
          </div>
        ) : (
          <Table columns={columns} data={filtered} keyExtractor={(w) => w.id} emptyMessage="Nenhuma turma encontrada" />
        )}
      </div>

      {/* Modal Workshop */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingWorkshop ? 'Editar Turma' : 'Nova Turma'} size="lg">
        <form onSubmit={handleSubmitWorkshop} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Select
              label="Grupo"
              value={formData.groupId}
              onChange={(e) => setFormData({ ...formData, groupId: Number(e.target.value) as 1 | 2, activityId: '', activityName: '' })}
              options={[{ value: '1', label: 'Grupo 1 — Físicas' }, { value: '2', label: 'Grupo 2 — Socioeducativas' }]}
            />
            <Select
              label="Atividade"
              value={formData.activityId}
              onChange={(e) => {
                const activity = activitiesForGroup.find((a) => a.id === e.target.value);
                setFormData({ ...formData, activityId: e.target.value, activityName: activity?.name || '' });
              }}
              options={[{ value: '', label: 'Selecione' }, ...activitiesForGroup.map((a) => ({ value: a.id, label: a.name }))]}
              disabled={!formData.groupId || activitiesLoading}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Dias da semana" value={formData.days} onChange={(e) => setFormData({ ...formData, days: e.target.value })} />
            <Input label="Horário de início" type="time" value={formData.startTime} onChange={(e) => setFormData({ ...formData, startTime: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Vagas" type="number" min="1" max="100" value={formData.vacancies} onChange={(e) => setFormData({ ...formData, vacancies: Number(e.target.value) })} />
            <Input label="Professor(a)" value={formData.professor} onChange={(e) => setFormData({ ...formData, professor: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-[#e5e5e5]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit">{editingWorkshop ? 'Salvar' : 'Criar'}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal Activity */}
      <Modal isOpen={activityModalOpen} onClose={() => setActivityModalOpen(false)} title={editingActivity ? 'Editar Atividade' : 'Nova Atividade'} size="md">
        <form onSubmit={handleSubmitActivity} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Nome da atividade"
              value={activityFormData.name}
              onChange={(e) => setActivityFormData({ ...activityFormData, name: e.target.value })}
              placeholder="Ex: Pilates, Yoga, Dança..."
              maxLength={100}
            />
            <Select
              label="Grupo"
              value={activityFormData.groupId}
              onChange={(e) => setActivityFormData({ ...activityFormData, groupId: Number(e.target.value) as 1 | 2 })}
              options={[{ value: '1', label: 'Grupo 1 — Físicas' }, { value: '2', label: 'Grupo 2 — Socioeducativas' }]}
            />
          </div>
          <p className="text-xs text-[#595959]">
            {editingActivity
              ? 'Alterar o nome atualiza todas as turmas vinculadas. O grupo não pode ser alterado para preservar a integridade das turmas existentes.'
              : 'O ID da atividade será gerado automaticamente a partir do nome (slug).'}
          </p>
          <div className="flex justify-end gap-3 pt-4 border-t border-[#e5e5e5]">
            <Button type="button" variant="secondary" onClick={() => setActivityModalOpen(false)}>Cancelar</Button>
            <Button type="submit">{editingActivity ? 'Salvar' : 'Criar'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={executeDeleteWorkshop}
        title="Excluir turma"
        message={`Tem certeza que deseja excluir a turma "${confirmDelete?.activityName}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={!!confirmDeleteActivity}
        onClose={() => setConfirmDeleteActivity(null)}
        onConfirm={executeDeleteActivity}
        title="Excluir atividade"
        message={`Tem certeza que deseja excluir a atividade "${confirmDeleteActivity?.name}"? Esta ação só é permitida se não houver turmas vinculadas.`}
        confirmText="Excluir"
        variant="danger"
      />
    </div>
  );
}