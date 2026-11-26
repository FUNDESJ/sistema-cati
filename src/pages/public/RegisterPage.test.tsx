import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RegisterPage } from './RegisterPage';
import { ConfirmationPage } from './ConfirmationPage';
import { makeCpf } from '../../data/registrations.mock';
import { INITIAL_WORKSHOPS } from '../../data/workshops';
import { ACTIVITIES } from '../../data/activities';
import { setWorkshops, setActivities } from '../../store';
import type { Registration } from '../../types';

// Comprovante como o servidor devolve: CPF e celular mascarados (LGPD).
const fakeRegistration: Registration = {
  id: 'insc-1730000000000-test01',
  participant: {
    name: 'Maria da Silva Teste',
    cpf: '***.888.***-77',
    birthDate: '1950-01-01',
    phone: '(XX) XXXXX-9999',
    neighborhood: 'Campinas',
  },
  group1WorkshopId: INITIAL_WORKSHOPS[0].id,
  group2WorkshopId: null,
  status: 'pendente',
  createdAt: new Date().toISOString(),
  homologatedAt: null,
};

vi.mock('../../services/registrationService', () => ({
  createRegistration: vi.fn(async () => ({
    success: true,
    registration: fakeRegistration,
    errors: {},
  })),
}));

// Mock da API pública de atividades
vi.mock('../../services/api', () => ({
  apiGet: vi.fn(async (url: string) => {
    if (url === '/activities') {
      return ACTIVITIES;
    }
    if (url === '/workshops') {
      return INITIAL_WORKSHOPS;
    }
    return [];
  }),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn(),
}));

beforeEach(() => {
  setWorkshops([...INITIAL_WORKSHOPS]);
  setActivities(ACTIVITIES);
});

function renderRegisterPage() {
  return render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  );
}

function renderWithRoutes() {
  return render(
    <MemoryRouter initialEntries={['/inscricao']}>
      <Routes>
        <Route path="/inscricao" element={<RegisterPage />} />
        <Route path="/inscricao/confirmacao" element={<ConfirmationPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function getComboboxByName(namePattern: RegExp): HTMLSelectElement {
  return screen.getByRole('combobox', { name: namePattern }) as HTMLSelectElement;
}

function getOptionValues(select: HTMLSelectElement): string[] {
  return Array.from(select.options).map((option) => option.value);
}

function getOptionTexts(select: HTMLSelectElement): string[] {
  return Array.from(select.options).map((option) => option.textContent ?? '');
}

function fillForm(user: ReturnType<typeof userEvent.setup>) {
  return (async () => {
    await user.type(screen.getByLabelText('Nome completo'), 'Maria da Silva Teste');
    await user.type(screen.getByLabelText('CPF'), makeCpf('999888777'));
    await user.type(screen.getByLabelText('Celular'), '48999999999');
    await user.type(screen.getByLabelText('Data de nascimento'), '1950-01-01');
    await user.selectOptions(screen.getByLabelText('Bairro de São José em que reside'), 'Campinas');

    const activityG1 = getComboboxByName(/Grupo 1.*Escolha uma atividade/);
    await user.selectOptions(activityG1, 'danca-salao');

    const workshopG1 = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);
    await waitFor(() => expect(workshopG1).toBeEnabled());
    await user.selectOptions(workshopG1, getOptionValues(workshopG1)[1]);
  })();
}

describe('RegisterPage — seleção dinâmica de atividade e turma', () => {
  it('o select de turma começa desabilitado com indicação clara', () => {
    renderRegisterPage();

    const workshopSelect = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);

    expect(workshopSelect).toBeDisabled();
    const hints = screen.getAllByText('É necessário escolher uma atividade primeiro.');
    expect(hints.length).toBeGreaterThanOrEqual(1);
  });

  it('Grupo 1: selecionar Dança de Salão mostra somente turmas de Dança de Salão', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const activitySelect = getComboboxByName(/Grupo 1.*Escolha uma atividade/);
    await user.selectOptions(activitySelect, 'danca-salao');

    const workshopSelect = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);

    await waitFor(() => expect(workshopSelect).toBeEnabled());

    const texts = getOptionTexts(workshopSelect);
    expect(texts).toHaveLength(7);
    expect(texts.filter((t) => t.includes('Segundas e Quartas'))).toHaveLength(3);
    expect(texts.filter((t) => t.includes('Terças e Quintas'))).toHaveLength(3);
    expect(texts.some((t) => t.includes('08:00'))).toBe(false);
    expect(texts.some((t) => t.includes('Alongamento'))).toBe(false);
    expect(texts.some((t) => t.includes('Ginástica'))).toBe(false);
  });

  it('Grupo 1: selecionar Alongamento e Autonomia mostra somente turmas de Alongamento e Autonomia', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const activitySelect = getComboboxByName(/Grupo 1.*Escolha uma atividade/);
    await user.selectOptions(activitySelect, 'alongamento-autonomia');

    const workshopSelect = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);

    await waitFor(() => expect(workshopSelect).toBeEnabled());

    const texts = getOptionTexts(workshopSelect);
    expect(texts).toHaveLength(12);
    expect(texts.filter((t) => t.includes('Segundas e Quartas'))).toHaveLength(5);
    expect(texts.filter((t) => t.includes('Terças e Quintas'))).toHaveLength(6);
    expect(texts.some((t) => t.includes('Dança'))).toBe(false);
    expect(texts.some((t) => t.includes('Hidro'))).toBe(false);
  });

  it('Grupo 1: alterar a atividade limpa a turma anteriormente selecionada', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const activitySelect = getComboboxByName(/Grupo 1.*Escolha uma atividade/);
    await user.selectOptions(activitySelect, 'danca-salao');

    const workshopSelect = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);
    await waitFor(() => expect(workshopSelect).toBeEnabled());

    const dancaOptions = getOptionValues(workshopSelect);
    await user.selectOptions(workshopSelect, dancaOptions[1]);
    expect(workshopSelect.value).toBe(dancaOptions[1]);

    await user.selectOptions(activitySelect, 'alongamento-autonomia');

    await waitFor(() => expect(workshopSelect.value).toBe(''));

    const turmaTexts = getOptionTexts(workshopSelect).filter((t) => t !== 'Selecione o dia e horário');
    expect(turmaTexts.every((t) => !t.includes('Dança'))).toBe(true);
    expect(turmaTexts).toHaveLength(11);
  });

  it('Grupo 2: selecionar Teatro mostra somente turmas de Teatro', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const activitySelect = getComboboxByName(/Grupo 2.*Escolha uma atividade/);
    await user.selectOptions(activitySelect, 'teatro');

    const workshopSelect = getComboboxByName(/Grupo 2.*Escolha o dia e horário/);

    await waitFor(() => expect(workshopSelect).toBeEnabled());

    const texts = getOptionTexts(workshopSelect);
    expect(texts).toHaveLength(7);
    expect(texts.filter((t) => t.includes('Segundas e Quartas'))).toHaveLength(3);
    expect(texts.filter((t) => t.includes('Terças e Quintas'))).toHaveLength(3);
    expect(texts.some((t) => t.includes('Canto'))).toBe(false);
  });

  it('Grupo 2: selecionar Canto mostra somente turmas de Canto', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const activitySelect = getComboboxByName(/Grupo 2.*Escolha uma atividade/);
    await user.selectOptions(activitySelect, 'canto');

    const workshopSelect = getComboboxByName(/Grupo 2.*Escolha o dia e horário/);

    await waitFor(() => expect(workshopSelect).toBeEnabled());

    const texts = getOptionTexts(workshopSelect);
    expect(texts).toHaveLength(9);
    expect(texts.filter((t) => t.includes('Segundas e Quartas'))).toHaveLength(4);
    expect(texts.filter((t) => t.includes('Terças e Quintas'))).toHaveLength(2);
    expect(texts.filter((t) => t.startsWith('Quintas'))).toHaveLength(2);
    expect(texts.some((t) => t.includes('Teatro'))).toBe(false);
  });

  it('Grupo 2: alterar a atividade limpa a turma anteriormente selecionada', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const activitySelect = getComboboxByName(/Grupo 2.*Escolha uma atividade/);
    await user.selectOptions(activitySelect, 'teatro');

    const workshopSelect = getComboboxByName(/Grupo 2.*Escolha o dia e horário/);
    await waitFor(() => expect(workshopSelect).toBeEnabled());

    const teatroOptions = getOptionValues(workshopSelect);
    await user.selectOptions(workshopSelect, teatroOptions[1]);
    expect(workshopSelect.value).toBe(teatroOptions[1]);

    await user.selectOptions(activitySelect, 'canto');

    await waitFor(() => expect(workshopSelect.value).toBe(''));

    const turmaTexts = getOptionTexts(workshopSelect).filter((t) => t !== 'Selecione o dia e horário');
    expect(turmaTexts.every((t) => !t.includes('Teatro'))).toBe(true);
    expect(turmaTexts).toHaveLength(8);
  });

  it('os options de turma indicam as vagas disponíveis', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const activitySelect = getComboboxByName(/Grupo 1.*Escolha uma atividade/);
    await user.selectOptions(activitySelect, 'danca-salao');

    const workshopSelect = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);
    await waitFor(() => expect(workshopSelect).toBeEnabled());

    const turmaTexts = getOptionTexts(workshopSelect).filter((t) => t !== 'Selecione o dia e horário');
    expect(turmaTexts.every((t) => t.includes('vagas'))).toBe(true);
  });
});

describe('RegisterPage — declaração de aceitação obrigatória', () => {
  it('bloqueia a submissão sem aceitar a declaração', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    await fillForm(user);

    await user.click(screen.getByRole('button', { name: 'Confirmar Inscrição' }));

    expect(
      await screen.findByText(/É necessário ler e aceitar os termos do Edital/),
    ).toBeInTheDocument();
  });

  it('a declaração exibe o texto completo do edital', () => {
    renderRegisterPage();

    expect(
      screen.getByText('Declaração de aceitação do Edital de Sorteio CATI 01/2027'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Declaro que compreendo e aceito os termos do Edital de Sorteio CATI 01\/2027/),
    ).toBeInTheDocument();
    expect(screen.getByText(/munícipe de São José/)).toBeInTheDocument();
  });

  it('permite submeter a inscrição com a declaração aceita', async () => {
    const user = userEvent.setup();
    renderWithRoutes();

    await fillForm(user);

    const checkbox = screen.getByLabelText(/Declaração de aceitação do Edital de Sorteio CATI 01\/2027/);
    await user.click(checkbox);

    await user.click(screen.getByRole('button', { name: 'Confirmar Inscrição' }));

    expect(
      await screen.findByText('Inscrição Confirmada!'),
    ).toBeInTheDocument();
  });
});

describe('RegisterPage — campo de celular', () => {
  it('formata o celular com máscara (48) 99999-9999 durante a digitação', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    const phoneInput = screen.getByLabelText('Celular');
    await user.type(phoneInput, '48999999999');

    expect(phoneInput).toHaveValue('(48) 99999-9999');
  });

  it('bloqueia a submissão com celular inválido', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    await user.type(screen.getByLabelText('Nome completo'), 'Maria da Silva Teste');
    await user.type(screen.getByLabelText('CPF'), makeCpf('999888777'));
    await user.type(screen.getByLabelText('Celular'), '4833334444');
    await user.type(screen.getByLabelText('Data de nascimento'), '1950-01-01');
    await user.selectOptions(screen.getByLabelText('Bairro de São José em que reside'), 'Campinas');

    const activityG1 = getComboboxByName(/Grupo 1.*Escolha uma atividade/);
    await user.selectOptions(activityG1, 'danca-salao');
    const workshopG1 = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);
    await waitFor(() => expect(workshopG1).toBeEnabled());
    await user.selectOptions(workshopG1, getOptionValues(workshopG1)[1]);

    const checkbox = screen.getByLabelText(/Declaração de aceitação do Edital de Sorteio CATI 01\/2027/);
    await user.click(checkbox);

    await user.click(screen.getByRole('button', { name: 'Confirmar Inscrição' }));

    expect(
      await screen.findByText(/Informe um celular válido com DDD/),
    ).toBeInTheDocument();
  });
});

describe('RegisterPage — campo de bairro', () => {
  it('oferece os bairros de São José no select', () => {
    renderRegisterPage();

    const select = screen.getByLabelText('Bairro de São José em que reside') as HTMLSelectElement;
    const optionTexts = Array.from(select.options).map((o) => o.textContent ?? '');

    expect(optionTexts.some((t) => t === 'Campinas')).toBe(true);
    expect(optionTexts.some((t) => t === 'Kobrasol')).toBe(true);
    expect(optionTexts.some((t) => t === 'Sertão do Maruim')).toBe(true);
  });

  it('bloqueia a submissão sem selecionar bairro', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    await user.type(screen.getByLabelText('Nome completo'), 'Maria da Silva Teste');
    await user.type(screen.getByLabelText('CPF'), makeCpf('999888777'));
    await user.type(screen.getByLabelText('Celular'), '48999999999');
    await user.type(screen.getByLabelText('Data de nascimento'), '1950-01-01');

    const activityG1 = getComboboxByName(/Grupo 1.*Escolha uma atividade/);
    await user.selectOptions(activityG1, 'danca-salao');
    const workshopG1 = getComboboxByName(/Grupo 1.*Escolha o dia e horário/);
    await waitFor(() => expect(workshopG1).toBeEnabled());
    await user.selectOptions(workshopG1, getOptionValues(workshopG1)[1]);

    const checkbox = screen.getByLabelText(/Declaração de aceitação do Edital de Sorteio CATI 01\/2027/);
    await user.click(checkbox);

    await user.click(screen.getByRole('button', { name: 'Confirmar Inscrição' }));

    expect(
      await screen.findByText(/Selecione o bairro de São José em que reside/),
    ).toBeInTheDocument();
  });
});