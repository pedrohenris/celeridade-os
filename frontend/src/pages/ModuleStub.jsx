// Placeholder de módulo — usado enquanto os 6 módulos não foram implementados
export default function ModuleStub({ title, description }) {
  return (
    <div className="card p-10 text-center">
      <div className="label-uppercase mb-3">Em construção</div>
      <h2 className="font-display font-bold text-2xl mb-2">{title}</h2>
      <p className="text-sm text-gray max-w-md mx-auto">{description}</p>
    </div>
  )
}
