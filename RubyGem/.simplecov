# frozen_string_literal: true

SimpleCov.configure do
  enable_coverage :branch
  cover 'lib/**/*.rb'
  formats :html, :json
end
