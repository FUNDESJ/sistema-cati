import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Info, AlertCircle } from 'lucide-react';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { ageAtReferenceDate, REFERENCE_DATE } from '../../domain/age';
import { isRegistrationOpen, getRegistrationPeriodMessage } from '../../domain/registrationPeriod';
import { isValidPhone, formatPhone } from '../../domain/phone';
import { SAO_JOSE_NEIGHBORHOODS } from '../../data/neighborhoods';
import { workshopLabel } from '../../data/workshops';
import {
  listWorkshopsByActivity,
  refreshPublicWorkshops,
  refreshPublicActivities,
  listActivitiesByGroup,
} from '../../services/classService';
import { createRegistration } from '../../services/registrationService';

const registrationSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  cpf: z.string().min(11, 'CPF deve ter 11 dígitos'),
  birthDate: z.string().min(1, 'Data de nascimento é obrigatória'),
  phone: z.string().refine((value) => isValidPhone(value), {
    message: 'Informe um celular válido com DDD. Ex: (48) 99999-9999',
  }),
  neighborhood: z.string().min(1, 'Selecione o bairro de São José em que reside'),
  group1ActivityId: z.string().nullable(),
  group1WorkshopId: z.string().nullable(),
  group2ActivityId: z.string().nullable(),
  group2WorkshopId: z.string().nullable(),
  acceptDeclaration: z.boolean().refine((accepted) => accepted, {
    message: 'É necessário ler e aceitar os termos do Edital de Sorteio CATI 01/2027 para prosseguir com a inscrição',
  }),
}).refine((data) => data.group1WorkshopId || data.group2WorkshopId, {
  message: 'Selecione pelo menos uma turma (Grupo 1 ou Grupo 2)',
  path: ['groups'],
});

type RegistrationForm = z.infer<typeof registrationSchema>;

const GROUP_LABELS: Record<1 | 2, string> = {
  1: 'Grupo 1 — Atividades Físicas',
  2: 'Grupo 2 — Atividades Socioeducativas',
};

interface GroupSelectorProps {
  groupId: 1 | 2;
  activityId: string | null;
  workshopId: string | null;
  onActivityChange: (activityId: string | null) => void;
  onWorkshopChange: (workshopId: string | null) => void;
  groupsError?: string;
  activityError?: string;
  loading?: boolean;
}

function GroupSelector({
  groupId,
  activityId,
  workshopId,
  onActivityChange,
  onWorkshopChange,
  groupsError,
  activityError,
  loading = false,
}: GroupSelectorProps) {
  const activities = listActivitiesByGroup(groupId);
  const availableWorkshops = activityId ? listWorkshopsByActivity(activityId) : [];

  const activitySelectId = `group${groupId}-activity`;
  const workshopSelectId = `group${groupId}-workshop`;

  const hasNoWorkshops = activityId !== null && availableWorkshops.length === 0;

  const workshopOptions = availableWorkshops.map((workshop) => ({
    value: workshop.id,
    label: `${workshopLabel(workshop)} · ${workshop.vacancies} vagas`,
  }));

  return (
    <div className="space-y-5 p-5 bg-[#fafafa] border border-[#d8d8d8] rounded-lg">
      <h3 id={`group${groupId}-title`} className="text-base font-semibold text-[#1a1a1a]">{GROUP_LABELS[groupId]}</h3>

      <div>
        <p id={`${activitySelectId}-step`} className="text-base font-medium text-[#1a1a1a] mb-1.5">
          Escolha uma atividade
        </p>
        <Select
          id={activitySelectId}
          label=""
          placeholder={loading && activities.length === 0
            ? 'Carregando atividades…'
            : activities.length === 0
              ? 'Nenhuma atividade cadastrada para este grupo'
              : 'Selecione uma atividade'}
          options={activities.map((a) => ({ value: a.id, label: a.name }))}
          value={activityId ?? ''}
          onChange={(e) => onActivityChange(e.target.value || null)}
          error={activityError}
          disabled={loading && activities.length === 0}
          className="text-base py-3"
          aria-labelledby={`group${groupId}-title ${activitySelectId}-step`}
        />
        {loading && activities.length === 0 && (
          <p className="mt-1.5 text-sm text-[#595959]" role="status">Carregando atividades…</p>
        )}
      </div>

      <div>
        <p id={`${workshopSelectId}-step`} className="text-base font-medium text-[#1a1a1a] mb-1.5">
          Escolha o dia e horário
        </p>
        <Select
          id={workshopSelectId}
          label=""
          placeholder={hasNoWorkshops
            ? (loading ? 'Carregando turmas…' : 'Nenhuma turma disponível')
            : activityId
              ? 'Selecione o dia e horário'
              : 'Escolha uma atividade primeiro'}
          options={hasNoWorkshops
            ? [{ value: '', label: loading ? 'Carregando turmas…' : 'Nenhuma turma disponível para esta atividade', disabled: true }]
            : workshopOptions}
          value={workshopId ?? ''}
          onChange={(e) => onWorkshopChange(e.target.value || null)}
          disabled={activityId === null || hasNoWorkshops}
          className="text-base py-3"
          aria-labelledby={`group${groupId}-title ${workshopSelectId}-step`}
          aria-describedby={activityId === null ? `${workshopSelectId}-hint` : undefined}
        />
        {activityId === null && (
          <p id={`${workshopSelectId}-hint`} className="mt-1.5 text-sm text-[#595959]">
            É necessário escolher uma atividade primeiro.
          </p>
        )}
        {hasNoWorkshops && !loading && (
          <p className="mt-1.5 text-sm font-medium text-[#8a5a00]" role="status">
            Esta atividade não possui turmas disponíveis no momento.
          </p>
        )}
      </div>

      {groupsError && (
        <p className="text-sm font-medium text-[#a61b1b]" role="alert">{groupsError}</p>
      )}
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [cpf, setCpf] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState<number | null>(null);
  const [isPriority, setIsPriority] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  // Verifica se o período de inscrição está aberto
  const registrationOpen = isRegistrationOpen();
  const periodMessage = getRegistrationPeriodMessage();

  // Scroll to top when component mounts (e.g., when navigating from home page)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  // Carrega atividades e turmas da API sempre (force=true) para garantir dados atualizados
  useEffect(() => {
    let mounted = true;
    Promise.all([
      refreshPublicActivities(true),
      refreshPublicWorkshops(true),
    ])
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setDataLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<RegistrationForm>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      name: '',
      cpf: '',
      birthDate: '',
      phone: '',
      neighborhood: '',
      group1ActivityId: null,
      group1WorkshopId: null,
      group2ActivityId: null,
      group2WorkshopId: null,
      acceptDeclaration: false,
    },
  });

  const handleBirthDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setBirthDate(value);
    setValue('birthDate', value, { shouldValidate: true });
    const calculatedAge = ageAtReferenceDate(value);
    setAge(calculatedAge);
    setIsPriority(calculatedAge !== null && calculatedAge >= 80);
  };

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
    let formatted = digits;
    if (digits.length > 9) formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
    else if (digits.length > 6) formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    else if (digits.length > 3) formatted = `${digits.slice(0, 3)}.${digits.slice(3)}`;
    setCpf(formatted);
    setValue('cpf', digits, { shouldValidate: true });
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
    const formatted = formatPhone(digits);
    setPhone(formatted);
    setValue('phone', digits, { shouldValidate: true });
  };

  const handleActivityChange = (group: 1 | 2, activityId: string | null) => {
    const activityField = group === 1 ? 'group1ActivityId' : 'group2ActivityId';
    const workshopField = group === 1 ? 'group1WorkshopId' : 'group2WorkshopId';
    setValue(activityField, activityId);
    setValue(workshopField, null, { shouldValidate: true });
  };

  const handleWorkshopChange = (group: 1 | 2, workshopId: string | null) => {
    const workshopField = group === 1 ? 'group1WorkshopId' : 'group2WorkshopId';
    setValue(workshopField, workshopId, { shouldValidate: true });
  };

  const onSubmit = async (data: RegistrationForm) => {
    setSubmitting(true);
    setServiceError(null);
    try {
      const result = await createRegistration({
        name: data.name,
        cpf: data.cpf,
        birthDate: data.birthDate,
        phone: data.phone,
        neighborhood: data.neighborhood,
        group1WorkshopId: data.group1WorkshopId,
        group2WorkshopId: data.group2WorkshopId,
      });

      if (result.success && result.registration) {
        navigate('/inscricao/confirmacao', { state: { registration: result.registration } });
      } else {
        setServiceError(
          Object.values(result.errors).join(' ') ||
            'Não foi possível concluir a inscrição. Verifique os dados e tente novamente.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const groupsError = (errors as unknown as { groups?: { message?: string } }).groups?.message;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1a1a1a] tracking-tight">Formulário de Inscrição</h1>
        <p className="mt-2 text-base text-[#3d3d3d]">Preencha seus dados e escolha as turmas desejadas.</p>
      </div>

      {/* Bloqueio fora do período de inscrição */}
      {!registrationOpen && (
        <div className="mb-8 p-6 bg-[#fbf3e0] border border-[#e8d9b0] rounded-lg" role="alert">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-[#8a5a00] flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-base font-semibold text-[#1a1a1a]">Inscrições indisponíveis no momento</p>
              <p className="mt-1 text-sm text-[#595959]">{periodMessage}</p>
              <p className="mt-2 text-sm text-[#595959]">
                Período de inscrição: <strong>05/01/2027 a 10/01/2027</strong>
              </p>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8" noValidate>
        {!registrationOpen && <div className="hidden" aria-hidden="true" />}
        <fieldset className="space-y-5">
          <legend className="text-lg sm:text-xl font-semibold text-[#1a1a1a] mb-3 w-full">Dados Pessoais</legend>

          <Input
            {...register('name')}
            label="Nome completo"
            placeholder="João da Silva"
            error={errors.name?.message}
            autoComplete="name"
            className="text-base py-3"
          />

          <Input
            label="CPF"
            placeholder="000.000.000-00"
            value={cpf}
            onChange={handleCpfChange}
            error={errors.cpf?.message}
            helperText="Digite apenas os 11 números. Ex: 123.456.789-00"
            maxLength={14}
            autoComplete="off"
            inputMode="numeric"
            className="text-base py-3"
          />

          <Input
            label="Celular"
            placeholder="(48) 99999-9999"
            value={phone}
            onChange={handlePhoneChange}
            error={errors.phone?.message}
            helperText="Com DDD. A formatação é automática."
            maxLength={15}
            autoComplete="tel-national"
            inputMode="numeric"
            type="tel"
            className="text-base py-3"
          />

          <Input
            label="Data de nascimento"
            type="date"
            value={birthDate}
            onChange={handleBirthDateChange}
            error={errors.birthDate?.message}
            max={REFERENCE_DATE.toISOString().split('T')[0]}
            autoComplete="bday"
            className="text-base py-3"
          />

          <Select
            label="Bairro de São José em que reside"
            placeholder="Selecione o bairro"
            options={SAO_JOSE_NEIGHBORHOODS.map((n) => ({ value: n, label: n }))}
            error={errors.neighborhood?.message}
            className="text-base py-3"
            {...register('neighborhood')}
          />

          {age !== null && (
            <div
              className={`flex items-center gap-3 px-4 py-3 rounded-lg border ${isPriority ? 'bg-[#fbf3e0] border-[#e8d9b0]' : 'bg-[#eaf2f7] border-[#cddfe8]'}`}
              role="status"
            >
              <Info className={`h-5 w-5 flex-shrink-0 ${isPriority ? 'text-[#8a5a00]' : 'text-[#1f4d6b]'}`} aria-hidden="true" />
              <p className="text-base font-medium text-[#1a1a1a]">
                Idade na data de referência (05/02/2027): <strong>{age} anos</strong>
                {isPriority && (
                  <> — <strong className="text-[#8a5a00]">Prioridade 80+</strong></>
                )}
              </p>
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="text-lg sm:text-xl font-semibold text-[#1a1a1a] mb-3 w-full">Escolha das Turmas</legend>
          <p className="text-base text-[#3d3d3d]">
            Escolha <strong>uma turma por grupo</strong>. É obrigatório escolher pelo menos um grupo.
          </p>

          <div className="grid md:grid-cols-2 gap-5">
            <GroupSelector
              groupId={1}
              activityId={watch('group1ActivityId')}
              workshopId={watch('group1WorkshopId')}
              onActivityChange={(id) => handleActivityChange(1, id)}
              onWorkshopChange={(id) => handleWorkshopChange(1, id)}
              groupsError={groupsError}
              loading={dataLoading}
            />

            <GroupSelector
              groupId={2}
              activityId={watch('group2ActivityId')}
              workshopId={watch('group2WorkshopId')}
              onActivityChange={(id) => handleActivityChange(2, id)}
              onWorkshopChange={(id) => handleWorkshopChange(2, id)}
              groupsError={groupsError}
              loading={dataLoading}
            />
          </div>

          {groupsError && (
            <p className="text-sm font-medium text-[#a61b1b]" role="alert">{groupsError}</p>
          )}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-lg sm:text-xl font-semibold text-[#1a1a1a] mb-3 w-full">Declaração de Aceitação</legend>

          <label
            htmlFor="accept-declaration"
            className={`
              flex items-start gap-4 p-5 rounded-lg border-2 cursor-pointer transition-colors
              ${errors.acceptDeclaration
                ? 'border-[#a61b1b] bg-[#fbeaea]'
                : 'border-[#d8d8d8] bg-[#fafafa] hover:border-[#006F44] hover:bg-[#e8f3ee]'
              }
            `}
          >
            <input
              {...register('acceptDeclaration')}
              id="accept-declaration"
              type="checkbox"
              className="mt-1 h-6 w-6 flex-shrink-0 rounded border-[#b8b8b8] text-[#006F44] accent-[#006F44] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#006F44] focus:ring-offset-2"
              aria-invalid={errors.acceptDeclaration ? 'true' : 'false'}
              aria-describedby={errors.acceptDeclaration ? 'accept-declaration-error' : undefined}
            />
            <span className="text-base text-[#3d3d3d] leading-relaxed">
              <strong className="block text-[#1a1a1a] mb-1">
                Declaração de aceitação do Edital de Sorteio CATI 01/2027
              </strong>
              Declaro que compreendo e aceito os termos do Edital de Sorteio CATI 01/2027,
              que sou munícipe de São José e que minha matrícula no CATI é vinculada a
              veracidade das informações prestadas neste formulário.
            </span>
          </label>

          {errors.acceptDeclaration && (
            <p id="accept-declaration-error" className="text-sm font-medium text-[#a61b1b]" role="alert">
              {errors.acceptDeclaration.message}
            </p>
          )}
        </fieldset>

        {serviceError && (
          <div className="flex items-start gap-3 p-4 bg-[#fbeaea] border border-[#a61b1b] rounded-lg" role="alert">
            <Info className="h-5 w-5 text-[#a61b1b] flex-shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-base text-[#a61b1b]">{serviceError}</p>
          </div>
        )}

        <div className="pt-4 border-t border-[#e5e5e5]">
          <Button type="submit" loading={submitting} fullWidth size="lg" className="text-base">
            Confirmar Inscrição
          </Button>
        </div>
      </form>
        {!registrationOpen && <div />}

      <div className="mt-8 p-5 bg-[#fafafa] border border-[#d8d8d8] rounded-lg text-base text-[#3d3d3d] space-y-2.5">
        <p><strong>Data de referência para cálculo de idade:</strong> 05/02/2027</p>
        <p><strong>Idade mínima:</strong> 60 anos completos até a data de referência</p>
        <p><strong>Prioridade:</strong> Pessoas com 80 anos ou mais têm prioridade no sorteio</p>
        <p><strong>Uma inscrição por CPF:</strong> A mais recente prevalece em caso de duplicidade</p>
      </div>
    </div>
  );
}