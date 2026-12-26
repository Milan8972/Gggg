;;; ============================================================================
;;; SurveyPro CAD 2025 — Road Engineering Module (Road_Engineering.lsp)
;;; Chainage, Alignment Stationing, L/R Offsets, XS, L-Section, Superelevation,
;;; Cut/Fill, Volume, and Pavement Quantity Estimation
;;; ============================================================================

(vl-load-com)

;; Format chainage as K+MMM.dd (e.g. 0+020.00)
(defun sp:fmt-ch (m / km remM)
  (setq km (fix (/ m 1000.0))
        remM (- m (* km 1000.0)))
  (strcat (itoa km) "+" (if (< remM 100.0) (if (< remM 10.0) "00" "0") "") (rtos remM 2 2))
)

;; 1. Chainage Generation along alignment
(defun c:SP_CHAINAGE ( / ent step len cur pt drv ang norm lyr pA pB)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "CHAINAGE" 2)
        ent (car (entsel "\nSelect road centerline alignment: ")))
  (if ent
    (progn
      (setq step (getreal "\nChainage interval (m) <20.0>: "))
      (if (or (null step) (<= step 0.0)) (setq step 20.0))
      (setq len (vlax-curve-getDistAtParam ent (vlax-curve-getEndParam ent))
            cur 0.0)
      (while (<= cur len)
        (setq pt   (vlax-curve-getPointAtDist ent cur)
              drv  (vlax-curve-getFirstDeriv ent (vlax-curve-getParamAtDist ent cur))
              ang  (atan (cadr drv) (car drv))
              norm (+ ang (/ pi 2.0))
              pA   (polar pt norm (* *SP:TEXT-HT* 0.8))
              pB   (polar pt (+ norm pi) (* *SP:TEXT-HT* 0.8)))
        (entmake (list '(0 . "LINE") (cons 8 lyr) (cons 10 pA) (cons 11 pB)))
        (sp:make-text (polar pt norm (* *SP:TEXT-HT* 1.4)) (sp:fmt-ch cur) *SP:TEXT-HT* norm lyr)
        (setq cur (+ cur step))
      )
      (princ (strcat "\n[SurveyPro] Chainage labeled to " (sp:fmt-ch len) " at " (rtos step 2 1) "m intervals."))
    )
  )
  (sp:end-cmd)
)

;; 2. Alignment Stationing (Major & Minor)
(defun c:SP_ALIGN_STATION () (c:SP_CHAINAGE))

;; 3. Left Offset Polyline
(defun c:SP_LEFT_OFFSET ( / ent off lyr obj res)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "ROAD_OFFSET" 6)
        ent (car (entsel "\nSelect centerline alignment: ")))
  (if ent
    (progn
      (setq off (getreal "\nLeft offset distance (m) <3.5>: "))
      (if (or (null off) (<= off 0.0)) (setq off 3.5))
      (setq obj (vlax-ename->vla-object ent))
      (setq res (vl-catch-all-apply 'vla-Offset (list obj (abs off))))
      (if (not (vl-catch-all-error-p res))
        (foreach o (vlax-safearray->list (vlax-variant-value res))
          (vla-put-Layer o lyr)
        )
      )
      (princ (strcat "\n[SurveyPro] Created LEFT offset at " (sp:fmt off) " m on " lyr))
    )
  )
  (sp:end-cmd)
)

;; 4. Right Offset Polyline
(defun c:SP_RIGHT_OFFSET ( / ent off lyr obj res)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "ROAD_OFFSET" 6)
        ent (car (entsel "\nSelect centerline alignment: ")))
  (if ent
    (progn
      (setq off (getreal "\nRight offset distance (m) <3.5>: "))
      (if (or (null off) (<= off 0.0)) (setq off 3.5))
      (setq obj (vlax-ename->vla-object ent))
      (setq res (vl-catch-all-apply 'vla-Offset (list obj (* -1.0 (abs off)))))
      (if (not (vl-catch-all-error-p res))
        (foreach o (vlax-safearray->list (vlax-variant-value res))
          (vla-put-Layer o lyr)
        )
      )
      (princ (strcat "\n[SurveyPro] Created RIGHT offset at " (sp:fmt off) " m on " lyr))
    )
  )
  (sp:end-cmd)
)

;; 5. Typical Road Cross Section
(defun c:SP_ROAD_XS ( / base cw sh cmb hw pts lyr)
  (sp:begin-cmd)
  (setq lyr  (sp:ensure-layer "XS_SECTION" 5)
        base (getpoint "\nPick insertion point for typical cross-section: "))
  (if base
    (progn
      (setq cw  (getreal "\nCarriageway width (m) <7.0>: "))
      (if (or (null cw) (<= cw 0.0)) (setq cw 7.0))
      (setq sh  (getreal "\nShoulder width each side (m) <1.5>: "))
      (if (or (null sh) (< sh 0.0)) (setq sh 1.5))
      (setq cmb (getreal "\nCrown camber (%) <2.5>: "))
      (if (null cmb) (setq cmb 2.5))
      (setq hw (/ cw 2.0)
            dropE (* hw (/ cmb 100.0))
            dropS (* (+ hw sh) (/ (+ cmb 1.0) 100.0))
            pts (list
                  (list (- (car base) (+ hw sh)) (- (cadr base) dropS))
                  (list (- (car base) hw)        (- (cadr base) dropE))
                  (list (car base)               (cadr base))
                  (list (+ (car base) hw)        (- (cadr base) dropE))
                  (list (+ (car base) (+ hw sh)) (- (cadr base) dropS))))
      (entmake
        (append
          (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") (cons 8 lyr)
                '(100 . "AcDbPolyline") (cons 90 (length pts)) '(70 . 0))
          (mapcar '(lambda (p) (list 10 (car p) (cadr p))) pts)
        )
      )
      (sp:make-text (list (- (car base) hw) (+ (cadr base) *SP:TEXT-HT*))
                    (strcat "CW=" (rtos cw 2 2) "m  SH=" (rtos sh 2 2) "m  Camber=" (rtos cmb 2 1) "%")
                    *SP:TEXT-HT* 0.0 lyr)
    )
  )
  (sp:end-cmd)
)

;; 6. Highway L-Section
(defun c:SP_LSECTION () (c:SP_PROFILE))

;; 7. Road Profile (Vertical Curve Grade Check)
(defun c:SP_ROAD_PROFILE ( / g1 g2 len kVal)
  (setq g1  (getreal "\nIncoming grade g1 (%): ")
        g2  (getreal "\nOutgoing grade g2 (%): ")
        len (getreal "\nVertical curve length L (m): "))
  (if (and g1 g2 len (> len 0.0))
    (progn
      (setq a (abs (- g1 g2))
            kVal (if (> a 0.0001) (/ len a) 0.0))
      (princ (strcat "\n  Algebraic Difference A = " (rtos a 2 2) "%  |  K-Value = " (rtos kVal 2 2) " m/%"))
    )
  )
  (princ)
)

;; 8. Superelevation Calculator
(defun c:SP_SUPERELEV ( / spd rad fmax emax eReq eDes)
  (setq spd  (getreal "\nDesign Speed V (km/h) <80>: "))
  (if (null spd) (setq spd 80.0))
  (setq rad  (getreal "\nCurve Radius R (m) <250>: "))
  (if (or (null rad) (<= rad 0.0)) (setq rad 250.0))
  (setq fmax 0.15 emax 0.07
        eReq (- (/ (* spd spd) (* 127.0 rad)) fmax)
        eDes (max 0.025 (min emax eReq)))
  (princ
    (strcat
      "\n--- SurveyPro Superelevation ---"
      "\n  Equilibrium e = " (rtos (* 100.0 eReq) 2 2) "%"
      "\n  Design e      = " (rtos (* 100.0 eDes) 2 2) "% (capped 2.5%-7.0%)"
    )
  )
  (princ)
)

;; 9. Earthwork Average End Area
(defun c:SP_EARTHWORK ( / a1 a2 dist vol)
  (setq a1   (getreal "\nSection Area A1 (m2): ")
        a2   (getreal "\nSection Area A2 (m2): ")
        dist (getreal "\nStation spacing L (m) <20>: "))
  (if (and a1 a2 dist)
    (progn
      (setq vol (* 0.5 (+ a1 a2) dist))
      (princ (strcat "\n  Average End Area Volume = " (rtos vol 2 3) " m3"))
    )
  )
  (princ)
)

;; 10. Cut and Fill Calculation
(defun c:SP_CUT_FILL ( / egl frl diff)
  (setq egl (getreal "\nExisting Ground Level EGL (m): ")
        frl (getreal "\nProposed Formation Level FRL (m): "))
  (if (and egl frl)
    (progn
      (setq diff (- frl egl))
      (if (>= diff 0.0)
        (princ (strcat "\n  FILL depth = " (sp:fmt diff) " m"))
        (princ (strcat "\n  CUT depth  = " (sp:fmt (abs diff)) " m"))
      )
    )
  )
  (princ)
)

;; 11. Prismoidal Volume Calculation
(defun c:SP_VOLUME ( / a1 am a2 dist vol)
  (setq a1   (getreal "\nStart Area A1 (m2): ")
        am   (getreal "\nMid Area Am (m2): ")
        a2   (getreal "\nEnd Area A2 (m2): ")
        dist (getreal "\nLength L (m): "))
  (if (and a1 am a2 dist)
    (progn
      (setq vol (* (/ dist 6.0) (+ a1 (* 4.0 am) a2)))
      (princ (strcat "\n  Prismoidal Volume = " (rtos vol 2 3) " m3"))
    )
  )
  (princ)
)

;; 12. Road Quantity Estimation
(defun c:SP_ROAD_QTY ( / len wid thk area vol)
  (setq len (getreal "\nRoad length (m): ")
        wid (getreal "\nLayer width (m): ")
        thk (getreal "\nCompacted layer thickness (m): "))
  (if (and len wid thk)
    (progn
      (setq area (* len wid)
            vol  (* area thk))
      (princ (strcat "\n  Surface Area = " (rtos area 2 2) " m2  |  Layer Volume = " (rtos vol 2 3) " m3"))
    )
  )
  (princ)
)

(princ "\n[SurveyPro] Road_Engineering.lsp loaded.")
(princ)
