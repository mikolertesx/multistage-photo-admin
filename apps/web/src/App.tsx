import { appEnv, siteName,  appApiURL} from './env'

function App() {
  console.log(appApiURL)

  return (
    <main className="page">
      <p className="env">{appEnv}</p>
      <h1>{siteName}</h1>
      <p>Hosted on CloudFront.</p>
    </main>
  )
}

export default App
