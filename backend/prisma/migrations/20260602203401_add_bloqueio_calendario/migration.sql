-- CreateTable
CREATE TABLE "BloqueioCalendario" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "guia_id" INTEGER NOT NULL,
    "data_inicio" DATETIME NOT NULL,
    "data_fim" DATETIME NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'dia_inteiro',
    "motivo" TEXT,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BloqueioCalendario_guia_id_fkey" FOREIGN KEY ("guia_id") REFERENCES "PerfilDeGuia" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "BloqueioCalendario_guia_id_idx" ON "BloqueioCalendario"("guia_id");
