package com.backend.Barbearia.controller;

import java.time.LocalDate;
import java.time.LocalTime;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import com.backend.Barbearia.dto.AgendamentoResponse;
import com.backend.Barbearia.dto.UsuarioLogado;
import com.backend.Barbearia.exception.RegraNegocioExeption;
import com.backend.Barbearia.model.Agendamento;
import com.backend.Barbearia.repository.RepositorioBarbeiro;
import com.backend.Barbearia.repository.RepositorioServico;
import com.backend.Barbearia.service.AgendamentoService;
import jakarta.servlet.http.HttpSession;

@Controller
public class ClienteController {
    private final AgendamentoService service;
    private final RepositorioServico servicos;
    private final RepositorioBarbeiro barbeiros;

    public ClienteController(AgendamentoService service, RepositorioServico servicos,
                             RepositorioBarbeiro barbeiros) {
        this.service = service;
        this.servicos = servicos;
        this.barbeiros = barbeiros;
    }

    private long clienteId(HttpSession session) {
        UsuarioLogado u = (UsuarioLogado) session.getAttribute("usuario");
        return u.getId();
    }

    @GetMapping("/cliente")
    public String inicio(HttpSession session, Model model) {
        long id = clienteId(session);
        model.addAttribute("proximos", service.proximos(id));
        model.addAttribute("anteriores", service.anteriores(id));
        return "cliente/agendamentos";
    }

    @GetMapping("/cliente/agendar")
    public String telaAgendar(@RequestParam(required = false) Long servicoId,
                              @RequestParam(required = false) Long barbeiroId,
                              @RequestParam(required = false) LocalDate data,
                              Model model) {
        preencher(model, servicoId, barbeiroId, data, null);
        return "cliente/agendar";
    }

    @PostMapping("/cliente/agendar")
    public String agendar(@RequestParam long servicoId, @RequestParam long barbeiroId,
                          @RequestParam LocalDate data, @RequestParam LocalTime hora,
                          HttpSession session, Model model, RedirectAttributes redirect) {
        try {
            service.agendar(clienteId(session), servicoId, barbeiroId, data, hora);
        } catch (RegraNegocioExeption e) {
            model.addAttribute("erro", e.getMessage());
            preencher(model, servicoId, barbeiroId, data, null);
            return "cliente/agendar";
        }
        redirect.addFlashAttribute("sucesso", "Horário agendado!");
        return "redirect:/cliente";
    }

    @GetMapping("/cliente/agendamentos/{id}/cancelar")
    public String telaCancelar(@PathVariable long id, HttpSession session, Model model,
                               RedirectAttributes redirect) {
        try {
            Agendamento a = service.doCliente(clienteId(session), id);
            model.addAttribute("agendamento", service.paraResponse(a));
            return "cliente/cancelar";
        } catch (RegraNegocioExeption e) {
            redirect.addFlashAttribute("erro", e.getMessage());
            return "redirect:/cliente";
        }
    }

    @PostMapping("/cliente/agendamentos/{id}/cancelar")
    public String cancelar(@PathVariable long id, HttpSession session, RedirectAttributes redirect) {
        try {
            service.cancelar(clienteId(session), id);
            redirect.addFlashAttribute("sucesso", "Agendamento cancelado.");
        } catch (RegraNegocioExeption e) {
            redirect.addFlashAttribute("erro", e.getMessage());
        }
        return "redirect:/cliente";
    }

    @GetMapping("/cliente/agendamentos/{id}/remarcar")
    public String telaRemarcar(@PathVariable long id,
                               @RequestParam(required = false) Long barbeiroId,
                               @RequestParam(required = false) LocalDate data,
                               HttpSession session, Model model, RedirectAttributes redirect) {
        Agendamento a;
        try {
            a = service.doCliente(clienteId(session), id);
        } catch (RegraNegocioExeption e) {
            redirect.addFlashAttribute("erro", e.getMessage());
            return "redirect:/cliente";
        }
        Long barbeiro = (barbeiroId != null) ? barbeiroId : a.getBarbeiroId();
        preencher(model, a.getServicoId(), barbeiro, data, a);
        return "cliente/agendar";
    }

    @PostMapping("/cliente/agendamentos/{id}/remarcar")
    public String remarcar(@PathVariable long id, @RequestParam long barbeiroId,
                           @RequestParam LocalDate data, @RequestParam LocalTime hora,
                           HttpSession session, Model model, RedirectAttributes redirect) {
        long cliente = clienteId(session);
        try {
            service.remarcar(cliente, id, barbeiroId, data, hora);
        } catch (RegraNegocioExeption e) {
            Agendamento a;
            try {
                a = service.doCliente(cliente, id);
            } catch (RegraNegocioExeption naoAchou) {
                redirect.addFlashAttribute("erro", naoAchou.getMessage());
                return "redirect:/cliente";
            }
            model.addAttribute("erro", e.getMessage());
            preencher(model, a.getServicoId(), barbeiroId, data, a);
            return "cliente/agendar";
        }
        redirect.addFlashAttribute("sucesso", "Horário remarcado!");
        return "redirect:/cliente";
    }

    private void preencher(Model model, Long servicoId, Long barbeiroId, LocalDate data, Agendamento remarcando) {
        LocalDate hoje = LocalDate.now();
        model.addAttribute("servicos", servicos.listar());
        model.addAttribute("barbeiros", barbeiros.listar());
        model.addAttribute("servicoId", servicoId);
        model.addAttribute("barbeiroId", barbeiroId);
        model.addAttribute("data", data);
        model.addAttribute("hoje", hoje);
        model.addAttribute("limite", hoje.plusDays(30));
        model.addAttribute("servicoEscolhido", servicoId == null ? null : servicos.buscarPorId(servicoId).orElse(null));
        model.addAttribute("barbeiroEscolhido", barbeiroId == null ? null : barbeiros.buscarPorId(barbeiroId).orElse(null));

        AgendamentoResponse remarcandoResponse = (remarcando == null) ? null : service.paraResponse(remarcando);
        model.addAttribute("remarcando", remarcandoResponse);

        if (servicoId != null && barbeiroId != null && data != null) {
            long ignorar = (remarcando == null) ? 0 : remarcando.getId();
            model.addAttribute("horarios", service.horariosLivres(barbeiroId, servicoId, data, ignorar));
        } else {
            model.addAttribute("horarios", null);
        }
    }
}
