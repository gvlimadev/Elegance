package com.backend.Barbearia.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import com.backend.Barbearia.dto.AgendamentoResponse;
import com.backend.Barbearia.exception.RegraNegocioExeption;
import com.backend.Barbearia.model.Agendamento;
import com.backend.Barbearia.model.Barbeiro;
import com.backend.Barbearia.model.Servico;
import com.backend.Barbearia.model.StatusAgendamento;
import com.backend.Barbearia.repository.RepositorioAgendamento;
import com.backend.Barbearia.repository.RepositorioBarbeiro;
import com.backend.Barbearia.repository.RepositorioCliente;
import com.backend.Barbearia.repository.RepositorioServico;

@Service
public class AgendamentoService {
    private static final int PASSO_MINUTOS = 30;
    private static final int DIAS_A_FRENTE = 30;
    private static final int HORAS_ANTES_PARA_ALTERAR = 2;

    private final RepositorioAgendamento agendamentos;
    private final RepositorioBarbeiro barbeiros;
    private final RepositorioServico servicos;
    private final RepositorioCliente clientes;

    public AgendamentoService(RepositorioAgendamento agendamentos, RepositorioBarbeiro barbeiros,
                              RepositorioServico servicos, RepositorioCliente clientes) {
        this.agendamentos = agendamentos;
        this.barbeiros = barbeiros;
        this.servicos = servicos;
        this.clientes = clientes;
    }

    public List<LocalTime> horariosLivres(long barbeiroId, long servicoId, LocalDate dia) {
        return horariosLivres(barbeiroId, servicoId, dia, 0);
    }

    public List<LocalTime> horariosLivres(long barbeiroId, long servicoId, LocalDate dia, long ignorarId) {
        Barbeiro b = barbeiros.buscarPorId(barbeiroId).orElseThrow();
        Servico s = servicos.buscarPorId(servicoId).orElseThrow();
        List<LocalTime> livres = new ArrayList<>();
        if (!b.getDiasDisponiveis().contains(dia.getDayOfWeek())) return livres;

        List<Agendamento> ocupados = agendamentos.doBarbeiroNoDia(barbeiroId, dia);
        LocalTime t = b.getHorarioInicio();
        while (!t.plusMinutes(s.getDuracaoMinutos()).isAfter(b.getHorarioFim())) {
            LocalDateTime ini = dia.atTime(t);
            LocalDateTime fim = ini.plusMinutes(s.getDuracaoMinutos());
            if (ini.isAfter(LocalDateTime.now()) && !bate(ini, fim, ocupados, ignorarId)) {
                livres.add(t);
            }
            t = t.plusMinutes(PASSO_MINUTOS);
        }
        return livres;
    }

    private boolean bate(LocalDateTime ini, LocalDateTime fim, List<Agendamento> ocupados, long ignorarId) {
        for (Agendamento a : ocupados) {
            if (a.getId() == ignorarId) continue;
            if (a.getStatus() == StatusAgendamento.CANCELADO) continue;
            if (a.getStatus() == StatusAgendamento.NAO_COMPARECEU) continue;
            if (ini.isBefore(a.getFim()) && a.getInicio().isBefore(fim)) return true;
        }
        return false;
    }

    public synchronized void agendar(long clienteId, long servicoId, long barbeiroId,
                                     LocalDate dia, LocalTime hora) {
        validarData(dia);
        validarUmPorDia(clienteId, dia, 0);
        if (!horariosLivres(barbeiroId, servicoId, dia).contains(hora)) {
            throw new RegraNegocioExeption("Esse horário não está mais livre. Escolha outro.");
        }
        Servico s = servicos.buscarPorId(servicoId).orElseThrow();
        LocalDateTime inicio = dia.atTime(hora);
        Agendamento novo = new Agendamento(agendamentos.proximoId(), clienteId, barbeiroId, servicoId,
                inicio, inicio.plusMinutes(s.getDuracaoMinutos()), StatusAgendamento.AGENDADO, false);
        agendamentos.salvar(novo);
    }

    public synchronized void cancelar(long clienteId, long agendamentoId) {
        Agendamento a = doCliente(clienteId, agendamentoId);
        validarPodeAlterar(a);
        a.setStatus(StatusAgendamento.CANCELADO);
        agendamentos.salvar(a);
    }

    public synchronized void remarcar(long clienteId, long agendamentoId, long barbeiroId,
                                      LocalDate dia, LocalTime hora) {
        Agendamento a = doCliente(clienteId, agendamentoId);
        validarPodeAlterar(a);
        validarData(dia);
        validarUmPorDia(clienteId, dia, a.getId());
        if (!horariosLivres(barbeiroId, a.getServicoId(), dia, a.getId()).contains(hora)) {
            throw new RegraNegocioExeption("Esse horário não está mais livre. Escolha outro.");
        }
        Servico s = servicos.buscarPorId(a.getServicoId()).orElseThrow();
        LocalDateTime inicio = dia.atTime(hora);
        a.setBarbeiroId(barbeiroId);
        a.setInicio(inicio);
        a.setFim(inicio.plusMinutes(s.getDuracaoMinutos()));
        agendamentos.salvar(a);
    }

    public Agendamento doCliente(long clienteId, long agendamentoId) {
        Agendamento a = agendamentos.buscarPorId(agendamentoId)
                .orElseThrow(() -> new RegraNegocioExeption("Agendamento não encontrado."));
        if (a.getClienteId() != clienteId) {
            throw new RegraNegocioExeption("Agendamento não encontrado.");
        }
        return a;
    }

    public List<AgendamentoResponse> proximos(long clienteId) {
        List<AgendamentoResponse> lista = new ArrayList<>();
        for (Agendamento a : agendamentos.doCliente(clienteId)) {
            if (ehProximo(a)) lista.add(paraResponse(a));
        }
        lista.sort(Comparator.comparing(AgendamentoResponse::getInicio));
        return lista;
    }

    public List<AgendamentoResponse> anteriores(long clienteId) {
        List<AgendamentoResponse> lista = new ArrayList<>();
        for (Agendamento a : agendamentos.doCliente(clienteId)) {
            if (!ehProximo(a)) lista.add(paraResponse(a));
        }
        lista.sort(Comparator.comparing(AgendamentoResponse::getInicio).reversed());
        return lista;
    }

    public AgendamentoResponse paraResponse(Agendamento a) {
        String nomeServico = servicos.buscarPorId(a.getServicoId()).map(Servico::getNome).orElse("?");
        String nomeBarbeiro = barbeiros.buscarPorId(a.getBarbeiroId()).map(Barbeiro::getNome).orElse("?");
        String nomeCliente = clientes.buscarPorId(a.getClienteId()).map(c -> c.getNome()).orElse("?");
        return new AgendamentoResponse(a.getId(), nomeServico, nomeBarbeiro, nomeCliente,
                a.getInicio(), a.getFim(), a.getStatus(), podeAlterar(a), a.isEncaixe());
    }

    private boolean ehProximo(Agendamento a) {
        boolean ativo = a.getStatus() == StatusAgendamento.AGENDADO
                || a.getStatus() == StatusAgendamento.EM_ATENDIMENTO;
        return ativo && a.getFim().isAfter(LocalDateTime.now());
    }

    private boolean podeAlterar(Agendamento a) {
        return a.getStatus() == StatusAgendamento.AGENDADO
                && LocalDateTime.now().plusHours(HORAS_ANTES_PARA_ALTERAR).isBefore(a.getInicio());
    }

    private void validarPodeAlterar(Agendamento a) {
        if (!podeAlterar(a)) {
            throw new RegraNegocioExeption("Só dá para cancelar ou remarcar até 2 horas antes do horário.");
        }
    }

    private void validarData(LocalDate dia) {
        LocalDate hoje = LocalDate.now();
        if (dia.isBefore(hoje)) {
            throw new RegraNegocioExeption("Escolha uma data a partir de hoje.");
        }
        if (dia.isAfter(hoje.plusDays(DIAS_A_FRENTE))) {
            throw new RegraNegocioExeption("Só dá para agendar até 30 dias à frente.");
        }
    }

    private void validarUmPorDia(long clienteId, LocalDate dia, long ignorarId) {
        for (Agendamento a : agendamentos.doCliente(clienteId)) {
            if (a.getId() == ignorarId) continue;
            if (a.getStatus() == StatusAgendamento.AGENDADO && a.getInicio().toLocalDate().equals(dia)) {
                throw new RegraNegocioExeption("Você já tem um agendamento neste dia.");
            }
        }
    }
}
