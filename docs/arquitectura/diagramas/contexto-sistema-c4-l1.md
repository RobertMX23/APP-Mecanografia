# Entregable Técnico (#0) — C4 Nivel 1: Contexto del Sistema (System Context)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Fase:** Diseño y Planeación de Arquitectura (C4 Model Nivel 1 — Vista Ejecutiva de Contexto)  
**Propósito:** Mostrar en una sola vista todos los **actores humanos** y **sistemas externos** que interactúan con `APP-Mecanografia`.

---

## 1. Diagrama C4 Nivel 1 — System Context (`flowchart TB`)

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TB
    %% =========================================================
    %% ACTORES HUMANOS
    %% =========================================================
    subgraph Actors["Actores"]
        Guest["Usuario Invitado / Estudiante\nPractica sin registro (Try-before-Login)\nen teclado ANSI / ISO / JIS"]
        DevUser["Usuario Registrado / Developer\nTracks: Progresivo, Noticias, Correos,\nC/C++/Lisp, JSON/AI Agents, Ghost y Arcade"]
        Recruiter["Reclutador / Público LinkedIn\nVerifica autenticidad de constancias\ny badges de velocidad/precisión"]
        B2BAdmin["Admin B2B / Bootcamp (Fase 4)\nGestiona grupos y consulta métricas"]
    end

    %% =========================================================
    %% SISTEMA EN FOCO
    %% =========================================================
    System["APP-Mecanografia\n[Sistema de Software — Polistack en GCP]\nMotor de mecanografía local-first (< 16 ms),\nprogresión adaptativa, modos código/IA/arcade\ny certificación verificable Open Badges 3.0"]

    %% =========================================================
    %% SISTEMAS EXTERNOS
    %% =========================================================
    subgraph External["Sistemas Externos"]
        OAuth["Google / GitHub OAuth\n(vía GCP Identity Platform)\nAutenticación federada"]
        NewsSrc["Fuentes de Noticias / Feeds RSS\nInsumo diario para cápsulas\npor tema de interés"]
        LinkedIn["LinkedIn / Open Badges 3.0\nPublicación y visualización de\ncredenciales verificables"]
    end

    %% Relaciones
    Guest -- "Escribe en Landing y Board\n(IndexedDB local)" --> System
    DevUser -- "Practica, sincroniza progreso\ny solicita certificación" --> System
    Recruiter -- "Consulta URL pública\nGET /v1/badges/{id}/verify" --> System
    B2BAdmin -- "Administra equipos y reportes" --> System

    System -- "Verifica identidad y emite JWT" --> OAuth
    System -- "Ingesta y cura cápsulas diarias\n(analytics-py)" --> NewsSrc
    System -- "Genera enlace de publicación\nOpen Badges 3.0 firmado (Ed25519)" --> LinkedIn
    LinkedIn -. "Tráfico orgánico (Growth Loop)" .-> Guest
```

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Diagrama ejecutivo C4 Nivel 1 (System Context) con actores y sistemas externos. |
