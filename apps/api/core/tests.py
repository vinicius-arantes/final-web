import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .models import TCC, Aluno, Curso, Departamento, Professor, UnidadeAcademica

TEMP_MEDIA = tempfile.mkdtemp()
PDF_BYTES = b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'


@override_settings(MEDIA_ROOT=TEMP_MEDIA)
class BaseAPITestCase(APITestCase):
    """Cria uma massa de dados mínima e reaproveitável por todas as classes."""

    @classmethod
    def setUpTestData(cls):
        cls.unidade = UnidadeAcademica.objects.create(nome='Instituto de Ciências Exatas', sigla='ICET')
        cls.depto = Departamento.objects.create(nome='Ciência da Computação', sigla='DCC', unidade_academica=cls.unidade)
        cls.curso = Curso.objects.create(nome='Sistemas de Informação', sigla='SI', codigo='G010')
        cls.aluno = Aluno.objects.create(nome='Ana Souza', matricula='202010001', curso=cls.curso)
        cls.outro_aluno = Aluno.objects.create(nome='Bruno Lima', matricula='202010002', curso=cls.curso)
        cls.profs = [
            Professor.objects.create(nome=nome, departamento=cls.depto)
            for nome in ['Prof. Ricardo', 'Prof. Helena', 'Prof. Marcos', 'Prof. Júlia']
        ]
        cls.tcc = TCC.objects.create(
            titulo='Aprendizado de máquina na agricultura',
            resumo='Estudo sobre visão computacional em lavouras.',
            palavras_chave='ml, agricultura',
            tipo='MONOGRAFIA',
            idioma='PT',
            aluno=cls.aluno,
            orientador=cls.profs[0],
            presidente=cls.profs[0],
            primeiro_membro=cls.profs[1],
            segundo_membro=cls.profs[2],
            semestre_letivo_defesa='2025/2',
            status='2',
        )

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA, ignore_errors=True)

    def tcc_payload(self, **overrides):
        data = {
            'titulo': 'Sistema web para gestão de TCCs',
            'resumo': 'Desenvolvimento de um frontend em Angular.',
            'palavras_chave': 'angular, django',
            'tipo': 'ARTIGO',
            'idioma': 'EN',
            'aluno': self.outro_aluno.id,
            'orientador': self.profs[1].id,
            'presidente': self.profs[1].id,
            'primeiro_membro': self.profs[2].id,
            'segundo_membro': self.profs[3].id,
            'semestre_letivo_defesa': '2026/1',
        }
        data.update(overrides)
        return data


class ListagemTests(BaseAPITestCase):
    def test_todos_os_endpoints_listam_sem_paginacao(self):
        endpoints = {
            '/api/unidades-academicas/': 1,
            '/api/departamentos/': 1,
            '/api/cursos/': 1,
            '/api/alunos/': 2,
            '/api/professores/': 4,
            '/api/tccs/': 1,
        }
        for url, esperado in endpoints.items():
            with self.subTest(url=url):
                resp = self.client.get(url)
                self.assertEqual(resp.status_code, status.HTTP_200_OK)
                self.assertIsInstance(resp.json(), list)  # o front depende disso: sem paginação
                self.assertEqual(len(resp.json()), esperado)

    def test_chaves_estrangeiras_vem_como_id(self):
        depto = self.client.get(f'/api/departamentos/{self.depto.id}/').json()
        self.assertEqual(depto['unidade_academica'], self.unidade.id)

        tcc = self.client.get(f'/api/tccs/{self.tcc.id}/').json()
        self.assertEqual(tcc['aluno'], self.aluno.id)
        self.assertEqual(tcc['orientador'], self.profs[0].id)
        self.assertIsNone(tcc['coorientador'])

    def test_tcc_traz_campos_display(self):
        tcc = self.client.get(f'/api/tccs/{self.tcc.id}/').json()
        self.assertEqual(tcc['status'], '2')
        self.assertEqual(tcc['status_display'], 'Aprovado')
        self.assertEqual(tcc['tipo_display'], 'Monografia')
        self.assertEqual(tcc['idioma_display'], 'Português')
        self.assertIsNone(tcc['arquivo'])


class BuscaTests(BaseAPITestCase):
    def test_busca_aluno_por_nome_e_matricula(self):
        self.assertEqual(len(self.client.get('/api/alunos/', {'search': 'ana'}).json()), 1)
        self.assertEqual(len(self.client.get('/api/alunos/', {'search': '202010002'}).json()), 1)

    def test_busca_professor_por_nome(self):
        resultado = self.client.get('/api/professores/', {'search': 'helena'}).json()
        self.assertEqual([p['nome'] for p in resultado], ['Prof. Helena'])

    def test_busca_tcc_por_titulo_e_resumo(self):
        self.assertEqual(len(self.client.get('/api/tccs/', {'search': 'agricultura'}).json()), 1)
        self.assertEqual(len(self.client.get('/api/tccs/', {'search': 'visão computacional'}).json()), 1)
        self.assertEqual(len(self.client.get('/api/tccs/', {'search': 'inexistente'}).json()), 0)

    def test_cursos_nao_tem_busca_no_servidor(self):
        # Documenta o comportamento: ?search é ignorado, a busca precisa ser feita no front
        self.assertEqual(len(self.client.get('/api/cursos/', {'search': 'zzz'}).json()), 1)


class TCCEscritaTests(BaseAPITestCase):
    def test_cria_tcc_com_upload_de_pdf(self):
        pdf = SimpleUploadedFile('trabalho.pdf', PDF_BYTES, content_type='application/pdf')
        resp = self.client.post('/api/tccs/', self.tcc_payload(arquivo=pdf), format='multipart')

        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.content)
        body = resp.json()
        self.assertEqual(body['status'], '0')  # default: Em Elaboração
        self.assertTrue(body['arquivo'].startswith('http://testserver/media/tccs/'))
        self.assertTrue(body['arquivo'].endswith('.pdf'))

    def test_cria_tcc_sem_arquivo_e_coorientador_vazio(self):
        # Em multipart, string vazia em FK opcional deve virar null
        resp = self.client.post('/api/tccs/', self.tcc_payload(coorientador=''), format='multipart')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.content)
        self.assertIsNone(resp.json()['coorientador'])
        self.assertIsNone(resp.json()['arquivo'])

    def test_campos_obrigatorios(self):
        resp = self.client.post('/api/tccs/', {}, format='multipart')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        for campo in ['titulo', 'resumo', 'palavras_chave', 'tipo', 'idioma', 'aluno',
                      'orientador', 'presidente', 'primeiro_membro', 'segundo_membro']:
            self.assertIn(campo, resp.json())

    def test_rejeita_status_invalido(self):
        resp = self.client.patch(f'/api/tccs/{self.tcc.id}/', {'status': '9'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_altera_status_via_patch_json(self):
        resp = self.client.patch(f'/api/tccs/{self.tcc.id}/', {'status': '3'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.json()['status_display'], 'Reprovado')
        self.tcc.refresh_from_db()
        self.assertEqual(self.tcc.status, '3')

    def test_exclui_tcc(self):
        resp = self.client.delete(f'/api/tccs/{self.tcc.id}/')
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(TCC.objects.filter(id=self.tcc.id).exists())


class EstatisticasTests(BaseAPITestCase):
    CHAVES = [
        'total_geral', 'por_status', 'por_tipo', 'por_idioma', 'por_semestre',
        'por_orientador', 'por_coorientador', 'por_curso', 'por_departamento',
        'por_unidade_academica',
    ]

    def test_formato_e_valores(self):
        TCC.objects.create(**{
            **self.tcc_payload(),
            'aluno': self.outro_aluno, 'orientador': self.profs[1], 'coorientador': self.profs[3],
            'presidente': self.profs[1], 'primeiro_membro': self.profs[2], 'segundo_membro': self.profs[3],
        })
        resp = self.client.get('/api/tccs/estatisticas/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        data = resp.json()

        self.assertEqual(sorted(data), sorted(self.CHAVES))
        self.assertEqual(data['total_geral'], 2)
        self.assertEqual(data['por_status'], {'Aprovado': 1, 'Em Elaboração': 1})
        self.assertEqual(data['por_tipo'], {'Monografia': 1, 'Artigo': 1})
        self.assertEqual(data['por_idioma'], {'Português': 1, 'Inglês': 1})
        self.assertEqual(data['por_semestre'], {'2025/2': 1, '2026/1': 1})
        self.assertEqual(data['por_orientador'], {'Prof. Ricardo': 1, 'Prof. Helena': 1})
        self.assertEqual(data['por_coorientador'], {'Prof. Júlia': 1})
        self.assertEqual(data['por_curso'], {'Sistemas de Informação': 2})
        self.assertEqual(data['por_unidade_academica'], {'Instituto de Ciências Exatas': 2})

    def test_banco_vazio(self):
        TCC.objects.all().delete()
        data = self.client.get('/api/tccs/estatisticas/').json()
        self.assertEqual(data['total_geral'], 0)
        self.assertEqual(data['por_status'], {})
