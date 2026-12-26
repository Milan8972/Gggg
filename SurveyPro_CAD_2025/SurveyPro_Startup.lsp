;;; ============================================================================
;;; SurveyPro CAD 2025 — Startup Loader (SurveyPro_Startup.lsp)
;;; Place inside AutoCAD Startup Suite (APPLOAD) or call from acaddoc.lsp
;;; ============================================================================

(vl-load-com)

(defun sp:startup ( / mainPath cuixPath)
  (setq mainPath
    (cond
      ((findfile "SurveyPro_Main.lsp"))
      ((findfile "C:\\SurveyPro_CAD_2025\\SurveyPro_Main.lsp"))
      (T nil)
    )
  )
  (setq cuixPath
    (cond
      ((findfile "SurveyPro.cuix"))
      ((findfile "C:\\SurveyPro_CAD_2025\\SurveyPro.cuix"))
      (T nil)
    )
  )

  ;; 1. Load partial CUIX if not yet loaded
  (if (and cuixPath (not (menugroup "SURVEYPRO")))
    (progn
      (vl-catch-all-apply 'vl-cmdf (list "_.CUILOAD" cuixPath))
      (princ (strcat "\n[SurveyPro] Loaded CUIX: " cuixPath))
    )
  )

  ;; 2. Load master AutoLISP controller and tool modules
  (if mainPath
    (progn
      (load mainPath)
      (c:SP_MAIN)
    )
    (princ "\n[SurveyPro Warning] SurveyPro_Main.lsp not found in Support File Search Path.")
  )

  ;; 3. Display Ribbon safely
  (if (= (getvar "RIBBONSTATE") 0)
    (vl-catch-all-apply 'vl-cmdf (list "_.RIBBON"))
  )

  ;; 4. Report workspace guidance
  (princ "\n[SurveyPro Startup] Complete. Switch workspace to 'SURVEYPRO 2025' if needed.")
  (princ)
)

(sp:startup)
