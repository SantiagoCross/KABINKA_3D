use std::path::Path;

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 4 {
        return Err("usage: kabinka-b3d input.b3d output.obj output.csv".into());
    }
    let input = Path::new(&args[1]);
    let output = Path::new(&args[2]);
    let spec = Path::new(&args[3]);
    let job = dowel::job::Job::open(input).map_err(std::io::Error::other)?;
    let parts = dowel::job::parts(&job).map_err(std::io::Error::other)?;
    if !job.skipped.is_empty() { eprintln!("skipped_panels:{}", job.skipped.join("|")); }
    if job.holes_lost > 0 { eprintln!("lost_holes:{}", job.holes_lost); }
    dowel::obj::save(output, &parts, job.project.as_ref(), &job.name).map_err(std::io::Error::other)?;
    let rows = dowel::panel::spec(&job.panels);
    let csv = dowel::report::spec_csv(&rows);
    let mut csv_bytes = vec![0xEF, 0xBB, 0xBF];
    csv_bytes.extend_from_slice(csv.as_bytes());
    dowel::write(spec, csv_bytes)?;
    eprintln!("converted {} parts", parts.len());
    Ok(())
}
