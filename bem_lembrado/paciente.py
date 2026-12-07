from .pessoa import Pessoa

class Paciente(Pessoa):
    def __init__(self, nome, idade, telefone, contato_de_emergencia, cuidador=None):
        super().__init__(nome, idade, telefone)
        self.contato_de_emergencia = contato_de_emergencia
        self.cuidador = cuidador

    def apresentar(self):
        cuidador = self.cuidador.nome if self.cuidador else "Não associado"
        return (
            super().apresentar() +
            f"Contato de Emergência:{self.contato_de_emergencia}|" +
            f"Cuidador:{cuidador}|"
        )