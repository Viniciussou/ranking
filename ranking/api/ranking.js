import { MongoClient, ServerApiVersion, ObjectId } from "mongodb";

const uri = process.env.MONGODB_URI;

const DATABASE_NAME =
  process.env.MONGODB_DATABASE || "campanha";

const COLLECTION_NAME =
  process.env.MONGODB_COLLECTION || "ranking";

let cachedClient = globalThis.__mongoClient || null;
let cachedDb = globalThis.__mongoDb || null;

async function conectarMongoDB() {

  if (!uri) {
    throw new Error(
      "MONGODB_URI não configurada na Vercel."
    );
  }

  if (cachedClient && cachedDb) {
    return cachedDb;
  }

  const client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true
    }
  });

  await client.connect();

  const db = client.db(DATABASE_NAME);

  globalThis.__mongoClient = client;
  globalThis.__mongoDb = db;

  cachedClient = client;
  cachedDb = db;

  return db;
}

function json(res, status, data) {

  res.status(status);

  res.setHeader(
    "Content-Type",
    "application/json; charset=utf-8"
  );

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  return res.json(data);
}

function validarNome(nome) {

  return (
    typeof nome === "string" &&
    nome.trim().length >= 1 &&
    nome.trim().length <= 60
  );

}

function validarValor(valor) {

  return (
    typeof valor === "number" &&
    Number.isFinite(valor) &&
    valor >= 0
  );

}

export default async function handler(req, res) {

  try {

    const db = await conectarMongoDB();

    const collection =
      db.collection(COLLECTION_NAME);


    /*
    ============================================================
    GET /api/ranking

    Retorna todos os apoiadores ordenados pelo valor.
    ============================================================
    */

    if (req.method === "GET") {

      const documentos =
        await collection
          .find({})
          .sort({
            valor: -1,
            criadoEm: 1
          })
          .toArray();


      const resultado =
        documentos.map(doc => ({

          _id: doc._id.toString(),

          nome: doc.nome,

          valor: Number(doc.valor || 0),

          criadoEm:
            doc.criadoEm || null,

          atualizadoEm:
            doc.atualizadoEm || null

        }));


      return json(
        res,
        200,
        {
          success: true,
          documents: resultado
        }
      );

    }


    /*
    ============================================================
    POST /api/ranking

    Cria novo apoiador.
    ============================================================
    */

    if (req.method === "POST") {

      const body =
        typeof req.body === "string"
          ? JSON.parse(req.body)
          : req.body;


      const nome =
        typeof body?.nome === "string"
          ? body.nome.trim()
          : "";


      const valor =
        Number(body?.valor);


      if (!validarNome(nome)) {

        return json(
          res,
          400,
          {
            success: false,
            error:
              "Nome inválido."
          }
        );

      }


      if (!validarValor(valor)) {

        return json(
          res,
          400,
          {
            success: false,
            error:
              "Valor inválido."
          }
        );

      }


      const agora =
        new Date();


      const documento = {

        nome,

        valor,

        criadoEm: agora,

        atualizadoEm: agora

      };


      const resultado =
        await collection.insertOne(
          documento
        );


      return json(
        res,
        201,
        {
          success: true,

          document: {

            _id:
              resultado.insertedId.toString(),

            ...documento

          }

        }
      );

    }


    /*
    ============================================================
    PUT /api/ranking?id=ID

    Atualiza apoiador.
    ============================================================
    */

    if (req.method === "PUT") {

      const id =
        req.query?.id;


      if (
        !id ||
        !ObjectId.isValid(id)
      ) {

        return json(
          res,
          400,
          {
            success: false,
            error:
              "ID inválido."
          }
        );

      }


      const body =
        typeof req.body === "string"
          ? JSON.parse(req.body)
          : req.body;


      const nome =
        typeof body?.nome === "string"
          ? body.nome.trim()
          : "";


      const valor =
        Number(body?.valor);


      if (!validarNome(nome)) {

        return json(
          res,
          400,
          {
            success: false,
            error:
              "Nome inválido."
          }
        );

      }


      if (!validarValor(valor)) {

        return json(
          res,
          400,
          {
            success: false,
            error:
              "Valor inválido."
          }
        );

      }


      const resultado =
        await collection.updateOne(

          {
            _id:
              new ObjectId(id)
          },

          {
            $set: {

              nome,

              valor,

              atualizadoEm:
                new Date()

            }

          }

        );


      if (
        resultado.matchedCount === 0
      ) {

        return json(
          res,
          404,
          {
            success: false,
            error:
              "Apoiador não encontrado."
          }
        );

      }


      return json(
        res,
        200,
        {
          success: true
        }
      );

    }


    /*
    ============================================================
    DELETE /api/ranking?id=ID

    Exclui apoiador.
    ============================================================
    */

    if (req.method === "DELETE") {

      const id =
        req.query?.id;


      if (
        !id ||
        !ObjectId.isValid(id)
      ) {

        return json(
          res,
          400,
          {
            success: false,
            error:
              "ID inválido."
          }
        );

      }


      const resultado =
        await collection.deleteOne({

          _id:
            new ObjectId(id)

        });


      if (
        resultado.deletedCount === 0
      ) {

        return json(
          res,
          404,
          {
            success: false,
            error:
              "Apoiador não encontrado."
          }
        );

      }


      return json(
        res,
        200,
        {
          success: true
        }
      );

    }


    /*
    ============================================================
    MÉTODO NÃO PERMITIDO
    ============================================================
    */

    res.setHeader(
      "Allow",
      "GET, POST, PUT, DELETE"
    );

    return json(
      res,
      405,
      {
        success: false,
        error:
          "Método não permitido."
      }
    );


  } catch (error) {

    console.error(
      "Erro MongoDB:",
      error
    );

    return json(
      res,
      500,
      {
        success: false,

        error:
          "Erro interno do servidor.",

        /*
        Não enviamos detalhes da conexão
        para o navegador.
        */

        details:
          process.env.NODE_ENV ===
          "development"
            ? error.message
            : undefined
      }
    );

  }

}